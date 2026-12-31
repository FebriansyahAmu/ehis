import type { Actor } from "@/lib/auth/actor";
import * as defaultDal from "@/lib/dal/intensif/kriteriaIntensifDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import { ACUAN_KRITERIA } from "@/lib/intensif/kriteria/acuan";
import { ARAH, daftarArah, type IsiKriteria } from "@/lib/intensif/kriteria/kriteria";
import { JENIS_INTENSIF, LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import type {
  AsalDraf, BerlakukanInput, BuatDrafInput, HapusDrafInput, KriteriaIntensifDTO, KriteriaJenisDTO, SimpanDrafInput, VersiLamaDTO,
} from "@/lib/schemas/master/kriteriaIntensif";
import { resolveActorNama } from "@/lib/services/actorName";
import { rsDayKey } from "@/lib/time/rsTime";
import { keKriteriaDTO, kePengesahan } from "./kriteriaDto";

interface Ketergantungan {
  dal?: typeof defaultDal;
  dalamTransaksi?: typeof transaction;
  namaPetugas?: typeof resolveActorNama;
}

const KOSONG: IsiKriteria = { masuk: [], keluar: [] };

export function makeKriteriaIntensifService({
  dal = defaultDal, dalamTransaksi = transaction, namaPetugas = resolveActorNama,
}: Ketergantungan = {}) {
  async function ambil(id: string): Promise<KriteriaIntensifDTO> {
    const baris = await dal.cari(id);
    if (!baris) throw Errors.notFound("Kriteria tidak ditemukan");
    return keKriteriaDTO(baris);
  }

  async function daftar(): Promise<KriteriaJenisDTO[]> {
    const [baris, lama, ruangan] = await Promise.all([dal.daftar(), dal.daftarLama(), dal.jumlahRuangan()]);
    const dto = baris.map(keKriteriaDTO);
    return JENIS_INTENSIF.map((jenis) => ({
      jenis,
      jumlahRuangan: ruangan.find((r) => r.locationType === jenis)?._count._all ?? 0,
      draf: dto.find((k) => k.jenis === jenis && k.status === "Draf") ?? null,
      berlaku: dto.find((k) => k.jenis === jenis && k.status === "Berlaku") ?? null,
      lama: lama.filter((v) => v.jenis === jenis).flatMap((v): VersiLamaDTO[] => {
        const pengesahan = kePengesahan(v);
        return pengesahan ? [{ ...pengesahan, id: v.id, jumlahMasuk: v.jumlahMasuk, jumlahKeluar: v.jumlahKeluar }] : [];
      }),
    }));
  }

  async function isiAwal(jenis: BuatDrafInput["jenis"], dari: AsalDraf): Promise<IsiKriteria> {
    if (dari === "kosong") return KOSONG;
    if (dari === "acuan") {
      const acuan = ACUAN_KRITERIA[jenis];
      if (!acuan) throw Errors.validation(`Belum ada acuan untuk ${LABEL_KELAS[jenis]}. Mulai dari daftar kosong.`);
      return acuan;
    }
    const berlaku = await dal.cariStatus(jenis, "Berlaku");
    if (!berlaku) throw Errors.conflict("Kriteria yang berlaku tidak ditemukan. Muat ulang halaman.");
    const { masuk, keluar } = keKriteriaDTO(berlaku);
    return { masuk, keluar };
  }

  async function buatDraf({ jenis, dari }: BuatDrafInput, actor: Actor): Promise<KriteriaIntensifDTO> {
    const [isi, oleh] = await Promise.all([isiAwal(jenis, dari), namaPetugas(actor)]);
    return keKriteriaDTO(await tolakKembar(dal.buat(jenis, isi, oleh), `Draf ${LABEL_KELAS[jenis]} sudah ada. Muat ulang halaman.`));
  }

  async function drafTerkini(id: string, version: number): Promise<KriteriaIntensifDTO> {
    const kriteria = await ambil(id);
    if (kriteria.status !== "Draf") throw Errors.forbiddenState("Kriteria yang sudah berlaku tidak bisa diubah. Buat draf baru.");
    if (kriteria.version !== version) throw Errors.conflictVersion("Draf ini sudah diubah petugas lain. Muat ulang halaman.");
    return kriteria;
  }

  function pastikan(berhasil: boolean): void {
    if (!berhasil) throw Errors.conflictVersion("Draf ini sudah diubah petugas lain. Muat ulang halaman.");
  }

  async function simpanDraf(id: string, { expectedVersion, masuk, keluar }: SimpanDrafInput, actor: Actor): Promise<KriteriaIntensifDTO> {
    await drafTerkini(id, expectedVersion);
    pastikan(await dal.ubahDraf(id, expectedVersion, { masuk, keluar }, await namaPetugas(actor)));
    return ambil(id);
  }

  async function hapusDraf(id: string, { expectedVersion }: HapusDrafInput, actor: Actor, kini = new Date()): Promise<{ id: string }> {
    await drafTerkini(id, expectedVersion);
    pastikan(await dal.hapusDraf(id, expectedVersion, await namaPetugas(actor), kini));
    return { id };
  }

  async function berlakukan(
    id: string, { expectedVersion, nomorSk, tanggalSk, penyusun }: BerlakukanInput, actor: Actor, kini = new Date(),
  ): Promise<KriteriaIntensifDTO> {
    const draf = await drafTerkini(id, expectedVersion);
    const kosong = ARAH.filter((arah) => daftarArah(draf, arah).length === 0);
    if (kosong.length > 0) throw Errors.validation(`Kriteria ${kosong.join(" dan ").toLowerCase()} masih kosong`);
    if (tanggalSk > rsDayKey(kini)) {
      const pesan = "Tanggal SK belum tiba";
      throw Errors.validation(pesan, { fields: { tanggalSk: pesan } });
    }
    const berlakuOleh = await namaPetugas(actor);
    const mengesahkan = dalamTransaksi(async (tx) => {
      await dal.gantikan(draf.jenis, kini, tx);
      const versi = (await dal.versiTerakhir(draf.jenis, tx)) + 1;
      pastikan(await dal.berlakukan(id, expectedVersion, { versi, nomorSk, tanggalSk: new Date(tanggalSk), penyusun, berlakuAt: kini, berlakuOleh }, tx));
    });
    await tolakKembar(mengesahkan, "Kriteria ini baru saja diberlakukan petugas lain. Muat ulang halaman.");
    return ambil(id);
  }

  return { daftar, ambil, buatDraf, simpanDraf, hapusDraf, berlakukan };
}

export const kriteriaIntensifService = makeKriteriaIntensifService();
