import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";

const denganLanjutan = {
  lanjutan: { where: { deletedAt: null }, orderBy: [{ waktu: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.FarmasiKlinisInclude;

export type CatatanEntity = NonNullable<Awaited<ReturnType<typeof cari>>>;
export type LanjutanEntity = CatatanEntity["lanjutan"][number];

export interface Penulis {
  oleh: string;
  authorUserId: string;
  authorPegawaiId: string | null;
}

export interface Penghapusan {
  deletedAt: Date;
  deletedOleh: string;
  alasanHapus: string;
}

export function listByKunjungan(kunjunganId: string) {
  return db().farmasiKlinis.findMany({
    where: { kunjunganId, deletedAt: null },
    include: denganLanjutan,
    orderBy: { createdAt: "desc" },
  });
}

const EFEK_DIBACA = 50;

export function listEfekPasien(patientId: string) {
  return db().farmasiKlinis.findMany({
    where: { jenis: "EfekSamping", deletedAt: null, kunjungan: { patientId, deletedAt: null, status: { not: "Cancelled" } } },
    include: { ...denganLanjutan, kunjungan: { select: { noKunjungan: true, unit: true, waktuKunjungan: true } } },
    orderBy: { createdAt: "desc" },
    take: EFEK_DIBACA,
  });
}

export function cari(id: string, kunjunganId: string, tx?: Tx) {
  return db(tx).farmasiKlinis.findFirst({ where: { id, kunjunganId }, include: denganLanjutan });
}

export async function kunci(id: string, tx: Tx): Promise<void> {
  await tx.$queryRaw`SELECT id FROM medicalrecord.farmasi_klinis WHERE id = ${id}::uuid FOR UPDATE`;
}

export interface BuatCatatan extends Penulis {
  id?: string;
  kunjunganId: string;
  jenis: string;
  obat: Prisma.InputJsonValue;
  isi: Prisma.InputJsonValue;
  cpptId: string | null;
  alergiIds: string[];
}

export const buat = (data: BuatCatatan, tx: Tx) => tx.farmasiKlinis.create({ data });

export async function hapus(id: string, data: Penghapusan, tx: Tx): Promise<number> {
  const { count } = await tx.farmasiKlinis.updateMany({ where: { id, deletedAt: null }, data });
  return count;
}

export const cariLanjutan = (id: string, catatanId: string) => db().farmasiKlinisLanjutan.findFirst({ where: { id, catatanId } });

export interface BuatLanjutan extends Penulis {
  id?: string;
  catatanId: string;
  jenis: string;
  waktu: Date;
  isi: Prisma.InputJsonValue;
  cpptId: string | null;
}

export const buatLanjutan = (data: BuatLanjutan, tx: Tx) => tx.farmasiKlinisLanjutan.create({ data });

export async function hapusLanjutan(id: string, data: Penghapusan, tx: Tx): Promise<number> {
  const { count } = await tx.farmasiKlinisLanjutan.updateMany({ where: { id, deletedAt: null }, data });
  return count;
}
