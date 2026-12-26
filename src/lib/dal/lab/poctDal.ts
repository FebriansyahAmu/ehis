import { db } from "@/lib/db/prisma";

const denganHasil = {
  items: { select: { labTestId: true, namaTes: true } },
  results: { orderBy: { createdAt: "desc" }, take: 1, include: { values: { orderBy: { urutan: "asc" } } } },
} as const;

export function listByKunjungan(kunjunganId: string) {
  return db().labOrder.findMany({
    where: { kunjunganId, jenis: "POCT", deletedAt: null },
    include: denganHasil,
    orderBy: [{ diterimaAt: "desc" }, { createdAt: "desc" }],
  });
}

export function cari(id: string, kunjunganId: string) {
  return db().labOrder.findFirst({ where: { id, kunjunganId, jenis: "POCT", deletedAt: null }, include: denganHasil });
}

export interface Pembatalan {
  dibatalkanAt: Date;
  dibatalkanOleh: string;
  alasanBatal: string;
}

export async function batalkan(id: string, authorUserId: string, pembatalan: Pembatalan): Promise<number> {
  const { count } = await db().labOrder.updateMany({
    where: { id, authorUserId, jenis: "POCT", status: "Selesai", deletedAt: null },
    data: { status: "Dibatalkan", ...pembatalan },
  });
  return count;
}

export type PoctEntity = Awaited<ReturnType<typeof listByKunjungan>>[number];
