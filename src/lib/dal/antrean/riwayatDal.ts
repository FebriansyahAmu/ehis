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

export function listDiLoket(
  saring: { loketId: string; aksi: readonly string[]; sejak: Date; sampai: Date | null; limit: number },
) {
  return db().antreanRiwayat.findMany({
    where: {
      loketId: saring.loketId,
      aksi: { in: [...saring.aksi] },
      waktu: { gte: saring.sejak, ...(saring.sampai ? { lte: saring.sampai } : {}) },
    },
    orderBy: { waktu: "desc" },
    take: saring.limit,
    select: {
      id: true,
      aksi: true,
      keterangan: true,
      oleh: true,
      waktu: true,
      antrean: { select: { awalan: true, angka: true } },
    },
  });
}

const PANGGILAN = {
  id: true,
  aksi: true,
  waktu: true,
  loket: { select: { nama: true } },
  antrean: {
    select: {
      id: true,
      status: true,
      awalan: true,
      angka: true,
      poli: { select: { location: { select: { nama: true } } } },
    },
  },
} satisfies Prisma.AntreanRiwayatSelect;

export type PanggilanEntity = Prisma.AntreanRiwayatGetPayload<{ select: typeof PANGGILAN }>;

export function listPanggilan(aksi: string, sejak: Date, limit: number): Promise<PanggilanEntity[]> {
  return db().antreanRiwayat.findMany({
    where: { aksi, waktu: { gte: sejak }, antreanId: { not: null } },
    orderBy: [{ waktu: "desc" }, { id: "desc" }],
    take: limit,
    select: PANGGILAN,
  });
}

export function findPanggilan(id: string, aksi: readonly string[], sejak: Date): Promise<PanggilanEntity | null> {
  return db().antreanRiwayat.findFirst({
    where: { id, aksi: { in: [...aksi] }, waktu: { gte: sejak }, antreanId: { not: null } },
    select: PANGGILAN,
  });
}
