import { createHash } from "node:crypto";
import type { Actor } from "@/lib/auth/actor";
import * as kriteriaDal from "@/lib/dal/intensif/kriteriaIntensifDal";
import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import { Errors } from "@/lib/errors/appError";
import { waktuMasukJenis } from "@/lib/intensif/masuk";
import { daftarArah, type Arah } from "@/lib/intensif/kriteria/kriteria";
import { periksaKeputusan, perluPrioritas, susunButir, type Prioritas } from "@/lib/intensif/kriteria/penilaian";
import { LABEL_KELAS, ruangIntensif, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type {
  BahanPenilaianDTO, ButirDinilai, PenilaianIntensifDTO, PenilaianStateDTO, SimpanPenilaianInput,
} from "@/lib/schemas/intensif/penilaian";
import { resolveActorNama } from "@/lib/services/actorName";
import { cariDpjp, pastikanDokter, type DokterTerdaftar } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { dataPasienService } from "./dataPasienService";
import { keKriteriaDTO } from "./kriteriaDto";

interface Ketergantungan {
  dal?: typeof penilaianDal;
  kriteria?: Pick<typeof kriteriaDal, "cariStatus">;
  dataPasien?: typeof dataPasienService;
  dokterAktif?: typeof cariDpjp;
  dokterDipilih?: typeof pastikanDokter;
  namaPetugas?: typeof resolveActorNama;
}

const galatIsian = (fields: Readonly<Record<string, string>>) => Errors.validation(Object.values(fields)[0], { fields });

const sidikDari = (isi: unknown): string => createHash("sha256").update(JSON.stringify(isi)).digest("hex");

const keDTO = (p: penilaianDal.BarisPenilaian): PenilaianIntensifDTO => ({
  id: p.id,
  arah: p.arah as Arah,
  jenis: p.jenisRuangan as JenisIntensif,
  ruanganNama: p.ruanganNama,
  kriteriaVersi: p.kriteriaVersi,
  nomorSk: p.nomorSk,
  butir: p.butir as unknown as ButirDinilai[],
  memenuhi: p.memenuhi,
  prioritas: p.prioritas as Prioritas | null,
  alasan: p.alasan,
  penilai: p.penilai,
  dokter: p.dokter,
  dokterPegawaiId: p.dokterPegawaiId,
  disetujuiAt: p.disetujuiAt?.toISOString() ?? null,
  dinilaiAt: p.createdAt.toISOString(),
});

export function makePenilaianIntensifService({
  dal = penilaianDal,
  kriteria = kriteriaDal,
  dataPasien = dataPasienService,
  dokterAktif = cariDpjp,
  dokterDipilih = pastikanDokter,
  namaPetugas = resolveActorNama,
}: Ketergantungan = {}) {
  async function muatKonteks(kunjunganId: string, kini: Date) {
    const kunjungan = await dal.kunjungan(kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    const ruangan = kunjungan.ruanganId ? await dal.ruangan(kunjungan.ruanganId) : null;
    if (!ruangan || !ruangIntensif(ruangan.locationType)) return { tempat: null, bahan: null };
    const jenis = ruangan.locationType;
    const masukAt = waktuMasukJenis(kunjungan.mutasi, kunjungan.dilayaniAt ?? kunjungan.waktuKunjungan, jenis);
    const tempat = { id: ruangan.id, nama: ruangan.nama, jenis, masukAt: masukAt.toISOString() };
    const baris = (await kriteria.cariStatus(jenis, "Berlaku")) ?? (await kriteria.cariStatus(jenis, "Draf"));
    if (!baris) return { tempat, bahan: null };
    const { id, status, pengesahan, masuk, keluar } = keKriteriaDTO(baris);
    const data = await dataPasien.muat(kunjungan, kini);
    const butir = { masuk: masuk.map((k) => susunButir(k, data, kini)), keluar: keluar.map((k) => susunButir(k, data, kini)) };
    const bahan: BahanPenilaianDTO = { kriteria: { id, status, pengesahan }, ...butir, sidik: sidikDari([id, butir]) };
    return { tempat, bahan };
  }

  async function dokterDari({ pegawaiId }: Actor): Promise<DokterTerdaftar | null> {
    const dokter = pegawaiId ? await dokterAktif(pegawaiId) : null;
    return dokter && { pegawaiId: dokter.pegawaiId, nama: dokter.nama };
  }

  async function dokterPemutus(pegawaiId: string | null): Promise<DokterTerdaftar> {
    if (!pegawaiId) throw galatIsian({ dokterPegawaiId: "Pilih dokter yang memutuskan" });
    return dokterDipilih(pegawaiId, "Dokter yang memutuskan", "dokterPegawaiId");
  }

  async function state(kunjunganId: string, actor: Actor, kini = new Date()): Promise<PenilaianStateDTO> {
    const [{ tempat, bahan }, riwayat, dokterSendiri] = await Promise.all([
      muatKonteks(kunjunganId, kini), dal.daftar(kunjunganId), dokterDari(actor),
    ]);
    return {
      tempat: tempat && { nama: tempat.nama, jenis: tempat.jenis, masukAt: tempat.masukAt },
      bahan,
      dokterSendiri,
      riwayat: riwayat.map(keDTO),
    };
  }

  async function catat(kunjunganId: string, input: SimpanPenilaianInput, actor: Actor, id: string | undefined, kini: Date) {
    const { tempat, bahan } = await muatKonteks(kunjunganId, kini);
    if (!tempat) throw Errors.forbiddenState("Pasien ini tidak sedang berada di ruangan intensif");
    if (!bahan) throw Errors.forbiddenState(`Kriteria ${LABEL_KELAS[tempat.jenis]} belum dibuat di Master`);
    if (bahan.sidik !== input.sidik) throw Errors.conflict("Data pasien atau kriterianya baru saja berubah. Periksa lagi tandanya, lalu simpan.");

    const { arah, memenuhi, alasan } = input;
    const daftar = daftarArah(bahan, arah);
    const terpenuhi = new Set(input.terpenuhi);
    if (daftar.length === 0) throw Errors.forbiddenState(`Kriteria ${arah.toLowerCase()} ${LABEL_KELAS[tempat.jenis]} masih kosong`);
    if ([...terpenuhi].some((kriteriaId) => !daftar.some((k) => k.id === kriteriaId))) throw Errors.conflict("Kriterianya sudah berubah. Muat ulang halaman.");
    const salah = periksaKeputusan(arah, { jumlah: daftar.length, terpenuhi: terpenuhi.size }, input);
    if (Object.keys(salah).length > 0) throw galatIsian(salah);
    const sendiri = await dokterDari(actor);
    const [dokter, penilai] = await Promise.all([sendiri ?? dokterPemutus(input.dokterPegawaiId), namaPetugas(actor)]);

    return dal.buat({
      id,
      kunjunganId,
      arah,
      jenisRuangan: tempat.jenis,
      ruanganId: tempat.id,
      ruanganNama: tempat.nama,
      kriteriaId: bahan.kriteria.id,
      kriteriaVersi: bahan.kriteria.pengesahan?.versi ?? null,
      nomorSk: bahan.kriteria.pengesahan?.nomorSk ?? null,
      butir: daftar.map((b): ButirDinilai => ({ ...b, terpenuhi: terpenuhi.has(b.id) })),
      memenuhi,
      prioritas: perluPrioritas(arah, memenuhi) ? input.prioritas : null,
      alasan: alasan || null,
      penilai,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
      dokter: dokter.nama,
      dokterPegawaiId: dokter.pegawaiId,
      disetujuiAt: sendiri ? kini : null,
      disetujuiUserId: sendiri ? actor.userId : null,
      createdAt: kini,
    });
  }

  async function simpan(
    kunjunganId: string, input: SimpanPenilaianInput, actor: Actor, permintaanId?: string, kini = new Date(),
  ): Promise<PenilaianIntensifDTO> {
    return keDTO(await simpanKiriman(
      () => catat(kunjunganId, input, actor, permintaanId, kini),
      () => kirimanMilik(permintaanId, actor, (id) => dal.cari(id, kunjunganId)),
    ));
  }

  async function konfirmasi(kunjunganId: string, penilaianId: string, actor: Actor, kini = new Date()): Promise<PenilaianIntensifDTO> {
    const penilaian = await dal.cari(penilaianId, kunjunganId);
    if (!penilaian) throw Errors.notFound("Penilaian tidak ditemukan");
    if (!actor.pegawaiId || penilaian.dokterPegawaiId !== actor.pegawaiId) {
      throw Errors.forbidden(`Penilaian ini hanya bisa dikonfirmasi oleh ${penilaian.dokter}`);
    }
    if (!penilaian.disetujuiAt) await dal.konfirmasi(penilaianId, kini, actor.userId);
    return keDTO((await dal.cari(penilaianId, kunjunganId)) ?? penilaian);
  }

  return { state, simpan, konfirmasi };
}

export const penilaianIntensifService = makePenilaianIntensifService();
