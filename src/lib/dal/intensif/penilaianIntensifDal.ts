import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";
import type { ButirDinilai } from "@/lib/schemas/intensif/penilaian";
import { RIWAYAT_RAWAT } from "./rawatDal";

export type BarisPenilaian = Prisma.PenilaianIntensifGetPayload<object>;

export function kunjungan(id: string, tx?: Tx) {
  return db(tx).kunjungan.findFirst({
    where: { id, deletedAt: null },
    select: {
      ...RIWAYAT_RAWAT,
      unit: true,
      areaRawat: true,
      status: true,
      version: true,
      kelas: true,
      patientId: true,
      ruanganId: true,
      asalMasuk: true,
      sep: { select: { noSep: true } },
    },
  });
}

export function ruangan(id: string, tx?: Tx) {
  return db(tx).location.findUnique({ where: { id }, select: { id: true, nama: true, locationType: true } });
}

export function gcsTerakhir(kunjunganIds: readonly string[]) {
  return db().observation.findFirst({
    where: { kunjunganId: { in: [...kunjunganIds] }, gcsEye: { gt: 0 }, gcsVerbal: { gt: 0 }, gcsMotor: { gt: 0 } },
    orderBy: [{ waktuObservasi: "desc" }, { createdAt: "desc" }],
    select: { gcsEye: true, gcsVerbal: true, gcsMotor: true, waktuObservasi: true },
  });
}

export function ventilasiBerjalan(kunjunganIds: readonly string[]) {
  return db().ventilasi.findMany({
    where: { kunjunganId: { in: [...kunjunganIds] }, selesaiAt: null, deletedAt: null },
    select: { jenis: true },
  });
}

export function daftar(kunjunganIds: readonly string[], tx?: Tx) {
  return db(tx).penilaianIntensif.findMany({ where: { kunjunganId: { in: [...kunjunganIds] } }, orderBy: { createdAt: "desc" } });
}

export function cari(id: string, kunjunganIds?: readonly string[]) {
  return db().penilaianIntensif.findFirst({ where: { id, kunjunganId: kunjunganIds && { in: [...kunjunganIds] } } });
}

export function listJawaban(kunjunganIds: readonly string[], tx?: Tx) {
  if (kunjunganIds.length === 0) return Promise.resolve([]);
  return db(tx).penilaianIntensif.findMany({
    where: { kunjunganId: { in: [...kunjunganIds] }, jawaban: { not: null } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, kunjunganId: true, mutasiId: true, jawaban: true, alasan: true, penilai: true, dokter: true, disetujuiAt: true, createdAt: true,
    },
  });
}

export type BarisJawaban = Awaited<ReturnType<typeof listJawaban>>[number];

export function buat({ butir, ...data }: Omit<Prisma.PenilaianIntensifUncheckedCreateInput, "butir"> & { butir: ButirDinilai[] }, tx?: Tx) {
  return db(tx).penilaianIntensif.create({ data: { ...data, butir: butir as unknown as Prisma.InputJsonValue } });
}

export async function konfirmasi(id: string, disetujuiAt: Date, disetujuiUserId: string): Promise<void> {
  await db().penilaianIntensif.updateMany({ where: { id, disetujuiAt: null }, data: { disetujuiAt, disetujuiUserId } });
}
