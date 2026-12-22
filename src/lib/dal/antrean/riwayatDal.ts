import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";

export interface CatatRiwayat {
  antreanId?: string;
  loketId?: string;
  aksi: string;
  keterangan?: string;
  data?: Prisma.InputJsonValue;
  oleh: string;
  olehUserId: string | null;
  waktu: Date;
}

export async function create(data: CatatRiwayat, tx?: Tx): Promise<void> {
  await db(tx).antreanRiwayat.create({ data });
}

export function listByAntrean(antreanId: string) {
  return db().antreanRiwayat.findMany({ where: { antreanId }, orderBy: { waktu: "asc" } });
}

export function listPanggilan(aksi: readonly string[], sejak: Date, limit: number) {
  return db().antreanRiwayat.findMany({
    where: { aksi: { in: [...aksi] }, waktu: { gte: sejak }, antreanId: { not: null } },
    orderBy: { waktu: "desc" },
    take: limit,
    select: {
      id: true,
      aksi: true,
      waktu: true,
      loket: { select: { nama: true } },
      antrean: {
        select: {
          id: true,
          awalan: true,
          angka: true,
          panggilanKe: true,
          poli: { select: { location: { select: { nama: true } } } },
        },
      },
    },
  });
}

export type PanggilanEntity = Awaited<ReturnType<typeof listPanggilan>>[number];
