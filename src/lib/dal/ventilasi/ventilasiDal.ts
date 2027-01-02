// ventilasiDal — Prisma murni medicalrecord.Ventilasi (log pemakaian ventilator per kunjungan).
// Read filter deletedAt: null, urut mulaiAt. Tanpa aturan bisnis; terima `tx?`. Selesai/koreksi/hapus
// = updateMany ber-penjaga (version / selesaiAt null / deletedAt null) → hasil count (0 = kalah balapan).

import { db, type Tx } from "@/lib/db/prisma";

export interface CreateVentilasiData {
  kunjunganId: string;
  jenis: string;
  jalanNapas: string;
  mulaiAt: Date;
  catatan: string | null;
  mulaiOleh: string;
  mulaiByUserId?: string | null;
  mulaiByPegawaiId?: string | null;
}

export interface SelesaiVentilasiData {
  selesaiAt: Date;
  caraSelesai: string;
  catatan?: string | null;
  selesaiOleh: string;
  selesaiByUserId?: string | null;
  selesaiByPegawaiId?: string | null;
}

export interface KoreksiVentilasiData {
  jenis: string;
  jalanNapas: string;
  mulaiAt: Date;
  selesaiAt: Date | null;
  caraSelesai: string | null;
  catatan: string | null;
  koreksiOleh: string;
  koreksiAlasan: string;
  koreksiAt: Date;
}

export type VentilasiEntity = NonNullable<Awaited<ReturnType<typeof findById>>>;

export function kunjunganRingkas(id: string, tx?: Tx) {
  return db(tx).kunjungan.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, unit: true, areaRawat: true, status: true, disposisi: true, waktuKunjungan: true, selesaiAt: true },
  });
}

export function list(kunjunganIds: readonly string[], tx?: Tx) {
  return db(tx).ventilasi.findMany({ where: { kunjunganId: { in: [...kunjunganIds] }, deletedAt: null }, orderBy: { mulaiAt: "asc" } });
}

/** Episode aktif lintas kunjungan anggota episode klaim (E-Klaim). */
export function listByKunjunganIds(kunjunganIds: string[], tx?: Tx) {
  if (kunjunganIds.length === 0) return Promise.resolve([]);
  return db(tx).ventilasi.findMany({
    where: { kunjunganId: { in: kunjunganIds }, deletedAt: null },
    select: { kunjunganId: true, jenis: true, mulaiAt: true, selesaiAt: true },
    orderBy: { mulaiAt: "asc" },
  });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).ventilasi.findUnique({ where: { id } });
}

export function create(data: CreateVentilasiData, tx?: Tx) {
  return db(tx).ventilasi.create({ data });
}

/** Stamp selesai sekali — penjaga selesaiAt null + versi. */
export async function selesai(id: string, version: number, data: SelesaiVentilasiData, tx?: Tx) {
  const r = await db(tx).ventilasi.updateMany({
    where: { id, deletedAt: null, selesaiAt: null, version },
    data: { ...data, version: { increment: 1 } },
  });
  return r.count;
}

export async function koreksi(id: string, version: number, data: KoreksiVentilasiData, tx?: Tx) {
  const r = await db(tx).ventilasi.updateMany({
    where: { id, deletedAt: null, version },
    data: { ...data, version: { increment: 1 } },
  });
  return r.count;
}

export async function softDelete(id: string, data: { deletedOleh: string; alasanHapus: string }, tx?: Tx) {
  const r = await db(tx).ventilasi.updateMany({
    where: { id, deletedAt: null },
    data: { ...data, deletedAt: new Date(), version: { increment: 1 } },
  });
  return r.count;
}
