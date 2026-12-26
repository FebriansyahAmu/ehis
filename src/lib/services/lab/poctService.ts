import type { Actor } from "@/lib/auth/actor";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as labOrderDal from "@/lib/dal/lab/labOrderDal";
import * as labResultDal from "@/lib/dal/lab/labResultDal";
import * as defaultDal from "@/lib/dal/lab/poctDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { susunBaris, type BarisHasil } from "@/lib/lab/aturanHasil";
import { galatWaktuPoct } from "@/lib/lab/waktuPoct";
import { hitungUmur } from "@/lib/pasien/usia";
import type { CriticalNotifDTO } from "@/lib/schemas/lab/labResult";
import type { PoctDTO, PoctInput, PoctKunjunganDTO, PoctOrderDTO } from "@/lib/schemas/lab/poct";
import type { LabKategoriDTO, LabTestDTO } from "@/lib/schemas/master/labTest";
import { resolveActorNama } from "@/lib/services/actorName";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { labTestService } from "@/lib/services/master/labTestService";
import { katalogOrderService } from "@/lib/services/tarif/katalogOrderService";
import { parseClientDateTime, rsDayKey, rsJam } from "@/lib/time/rsTime";
import { toValueDTO } from "./labResultService";
import { susunHasil } from "./susunHasil";

const TEMPAT = "Di ruangan (POCT)";

type Kunjungan = NonNullable<kunjunganDal.KunjunganEntity>;

function barisTes({ id, kode, nama, kategori }: LabTestDTO, katalog: readonly LabTestDTO[], { gender, tanggalLahir }: Kunjungan["pasien"], pada: Date): BarisHasil<LabKategoriDTO>[] {
  return susunBaris([{ id, labTestId: id, kode, nama, kategori }], katalog, {
    gender: gender as "L" | "P",
    umur: hitungUmur(tanggalLahir?.toISOString(), rsDayKey(pada)),
  });
}

function toDTO({ results: [hasil], items: [tes], ...o }: defaultDal.PoctEntity, actor: Actor): PoctDTO {
  return {
    id: o.id,
    labTestId: tes?.labTestId ?? null,
    nama: tes?.namaTes ?? "",
    waktu: (o.diterimaAt ?? o.createdAt).toISOString(),
    alat: o.alat ?? "",
    petugas: o.penulis,
    catatan: o.catatan,
    nilai: (hasil?.values ?? []).map(toValueDTO),
    laporanKritis: (hasil?.criticalNotifs as CriticalNotifDTO[] | null) ?? [],
    milikSaya: o.authorUserId === actor.userId,
    dibatalkan: o.dibatalkanAt && { pada: o.dibatalkanAt.toISOString(), oleh: o.dibatalkanOleh ?? "", alasan: o.alasanBatal ?? "" },
  };
}

export function makePoctService({ dal = defaultDal, kini = () => new Date() }: { dal?: typeof defaultDal; kini?: () => Date } = {}) {
  async function wajibKunjungan(kunjunganId: string): Promise<Kunjungan> {
    const kunjungan = await kunjunganDal.findById(kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    return kunjungan;
  }

  const list = async (kunjunganId: string, actor: Actor): Promise<PoctDTO[]> =>
    (await dal.listByKunjungan(kunjunganId)).map((o) => toDTO(o, actor));

  async function muat(kunjunganId: string, actor: Actor): Promise<PoctKunjunganDTO> {
    const [{ pasien }, katalog, hasil] = await Promise.all([wajibKunjungan(kunjunganId), labTestService.listPoct(), list(kunjunganId, actor)]);
    return {
      tes: katalog.map((tes) => ({ id: tes.id, nama: tes.nama, kategori: tes.kategori, baris: barisTes(tes, katalog, pasien, kini()) })),
      hasil,
    };
  }

  function bacaWaktu(isian: string, tiba: Date): Date {
    const waktu = parseClientDateTime(isian);
    if (!waktu) throw Errors.validation("Waktu pemeriksaan tidak valid");
    const galat = galatWaktuPoct(waktu, { kini: kini(), tiba });
    if (galat) throw Errors.validation(galat);
    return waktu;
  }

  async function simpan(kunjunganId: string, input: PoctInput, actor: Actor, id: string | undefined): Promise<string> {
    const [kunjungan, katalog] = await Promise.all([wajibKunjungan(kunjunganId), labTestService.listPoct()]);
    const tes = katalog.find((t) => t.id === input.labTestId);
    if (!tes) throw Errors.validation("Pemeriksaan ini tidak bisa dikerjakan di ruangan. Muat ulang daftarnya.");
    const waktu = bacaWaktu(input.waktu, kunjungan.waktuKunjungan);
    const hasil = susunHasil(barisTes(tes, katalog, kunjungan.pasien, waktu), input, rsJam(kini()));
    const [petugas, layanan] = await Promise.all([resolveActorNama(actor), katalogOrderService.lab(kunjungan, [tes.id])]);
    const penulis = { authorUserId: actor.userId, authorPegawaiId: actor.pegawaiId };

    return transaction(async (tx) => {
      const order = await labOrderDal.create({
        id,
        kunjunganId,
        jenis: "POCT",
        labNama: TEMPAT,
        catatan: input.catatan,
        prioritas: "Rutin",
        status: "Selesai",
        alat: input.alat,
        penulis: petugas,
        diterimaAt: waktu,
        diterimaOleh: petugas,
        diterimaOlehPegawaiId: actor.pegawaiId,
        ...penulis,
        items: [{
          labTestId: tes.id,
          kodeTes: tes.kode,
          namaTes: tes.nama,
          kategori: tes.kategori,
          waktuTunggu: tes.waktuTunggu,
          harga: layanan(tes.id, tes.nama)?.tarif?.harga,
        }],
      }, tx);
      await labResultDal.create({ labOrderId: order.id, kunjunganId, analis: petugas, catatan: input.catatan, ...penulis, ...hasil }, tx);
      return order.id;
    });
  }

  async function muatSatu(id: string, kunjunganId: string) {
    const hasil = await dal.cari(id, kunjunganId);
    if (!hasil) throw Errors.notFound("Hasil POCT tidak ditemukan");
    return hasil;
  }

  async function kiriman(permintaanId: string | undefined, kunjunganId: string, actor: Actor) {
    const lama = await kirimanMilik(permintaanId, actor, (id) => dal.cari(id, kunjunganId));
    if (lama?.dibatalkanAt) throw Errors.conflict("Hasil ini sudah dibatalkan. Simpan sekali lagi bila tetap ingin dicatat.");
    return lama;
  }

  async function catat(kunjunganId: string, input: PoctInput, actor: Actor, permintaanId?: string): Promise<PoctDTO> {
    const hasil = await simpanKiriman(
      async () => muatSatu(await simpan(kunjunganId, input, actor, permintaanId), kunjunganId),
      () => kiriman(permintaanId, kunjunganId, actor),
    );
    return toDTO(hasil, actor);
  }

  async function batal(kunjunganId: string, id: string, alasan: string, actor: Actor): Promise<PoctDTO> {
    const { authorUserId } = await muatSatu(id, kunjunganId);
    if (authorUserId !== actor.userId) throw Errors.forbidden("Hasil ini hanya bisa dibatalkan oleh petugas yang mencatatnya");
    const jumlah = await dal.batalkan(id, actor.userId, {
      dibatalkanAt: kini(),
      dibatalkanOleh: await resolveActorNama(actor),
      alasanBatal: alasan,
    });
    if (jumlah === 0) throw Errors.conflict("Hasil ini sudah dibatalkan");
    return toDTO(await muatSatu(id, kunjunganId), actor);
  }

  async function listUntukOrder(labOrderId: string, actor: Actor): Promise<PoctOrderDTO> {
    const order = await labOrderDal.findById(labOrderId);
    if (!order || order.deletedAt) throw Errors.notFound("Order lab tidak ditemukan");
    return { kunjunganId: order.kunjunganId, hasil: await list(order.kunjunganId, actor) };
  }

  return { muat, catat, batal, listUntukOrder };
}

export const poctService = makePoctService();
