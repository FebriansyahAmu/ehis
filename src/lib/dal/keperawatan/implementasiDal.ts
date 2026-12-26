// implementasiDal — Prisma murni medicalrecord.AsuhanImplementasi (implementasi tindakan keperawatan).
// Append-only: create (batch satu sesi) + soft-delete beralasan. Read menyertakan diagnosa induk
// (snapshot tampilan). Tanpa aturan bisnis; terima `tx?`.

import { db, type Tx } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";

const withAsuhan = {
  asuhan: { select: { diagnosa: true, kodeSdki: true } },
} satisfies Prisma.AsuhanImplementasiInclude;

export interface CreateImplementasiData {
  id: string;
  kunjunganId: string;
  asuhanId: string;
  sesiId: string;
  kategori: string;
  tindakan: string;
  dariRencana: boolean;
  status: string;
  respon: string | null;
  alasan: string | null;
  alasanCatatan: string | null;
  sifat: string;
  pemberiInstruksi: string | null;
  pemberiInstruksiId: string | null;
  waktu: Date;
  shift: string;
  perawat: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

export type ImplementasiEntity = Awaited<ReturnType<typeof listByKunjungan>>[number];

export function listByKunjungan(kunjunganId: string, tx?: Tx) {
  return db(tx).asuhanImplementasi.findMany({
    where: { kunjunganId, deletedAt: null },
    orderBy: [{ waktu: "desc" }, { createdAt: "desc" }],
    include: withAsuhan,
  });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).asuhanImplementasi.findUnique({ where: { id }, include: withAsuhan });
}

export async function createMany(rows: CreateImplementasiData[], tx?: Tx) {
  const r = await db(tx).asuhanImplementasi.createMany({ data: rows });
  return r.count;
}

export async function softDelete(id: string, data: { deletedOleh: string; alasanHapus: string }, tx?: Tx) {
  const r = await db(tx).asuhanImplementasi.updateMany({
    where: { id, deletedAt: null },
    data: { ...data, deletedAt: new Date() },
  });
  return r.count;
}
