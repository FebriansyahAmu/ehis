import { db, type Tx } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";
import type { CpptIsiDTO } from "@/lib/schemas/cppt/cppt";

export interface KolomIsi {
  jenisCatatan: string;
  subjektif: string | null;
  objektif: string | null;
  asesmen: string | null;
  planning: string | null;
  instruksi: string | null;
  tbakPemberi: string | null;
  tbakMetode: string | null;
  tbakTulis: boolean | null;
  tbakBaca: boolean | null;
  tbakKonfirmasi: boolean | null;
}

export interface CreateCpptData extends Partial<KolomIsi> {
  id?: string;
  kunjunganId: string;
  profesi: string;
  penulis: string;
  jenisCatatan: string;
  verified?: boolean | null;
  flagged: boolean;
  waktuCatatan: Date;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

export interface UbahCpptData extends Partial<KolomIsi> {
  verified?: boolean | null;
  verifiedBy?: string | null;
  verifiedByUserId?: string | null;
  verifiedAt?: Date | null;
}

export interface CatatRiwayatData {
  cpptId: string;
  versi: number;
  isi: CpptIsiDTO;
  verifiedBy: string | null;
  verifiedAt: Date | null;
  diubahOleh: string;
  diubahNama: string;
  diubahPada: Date;
}

const denganJumlahRiwayat = { _count: { select: { riwayat: true } } } satisfies Prisma.CpptInclude;

export type CpptEntity = NonNullable<Awaited<ReturnType<typeof findById>>>;
export type CpptRiwayatEntity = Awaited<ReturnType<typeof listRiwayat>>[number];

export function list(kunjunganId: string, tx?: Tx) {
  return db(tx).cppt.findMany({
    where: { kunjunganId, deletedAt: null },
    orderBy: { waktuCatatan: "desc" },
    include: denganJumlahRiwayat,
  });
}

export function listDokter(kunjunganIds: readonly string[], { mulaiAt, akhirAt }: { mulaiAt: Date; akhirAt: Date }) {
  return db().cppt.findMany({
    where: { kunjunganId: { in: [...kunjunganIds] }, profesi: "Dokter", deletedAt: null, waktuCatatan: { gte: mulaiAt, lt: akhirAt } },
    orderBy: { waktuCatatan: "desc" },
    include: denganJumlahRiwayat,
  });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).cppt.findUnique({ where: { id }, include: denganJumlahRiwayat });
}

export function create(data: CreateCpptData, tx?: Tx) {
  return db(tx).cppt.create({ data, include: denganJumlahRiwayat });
}

export async function ubahBilaVersi(id: string, versi: number, data: UbahCpptData, tx?: Tx): Promise<boolean> {
  const { count } = await db(tx).cppt.updateMany({
    where: { id, version: versi, deletedAt: null },
    data: { ...data, version: { increment: 1 } },
  });
  return count > 0;
}

export async function tandai(id: string, flagged: boolean, tx?: Tx): Promise<void> {
  await db(tx).cppt.updateMany({ where: { id, deletedAt: null }, data: { flagged } });
}

export async function softDelete(id: string, tx?: Tx): Promise<void> {
  await db(tx).cppt.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
}

export async function catatRiwayat({ isi, ...data }: CatatRiwayatData, tx?: Tx): Promise<void> {
  await db(tx).cpptRiwayat.create({ data: { ...data, isi: { ...isi } } });
}

export function listRiwayat(cpptId: string, tx?: Tx) {
  return db(tx).cpptRiwayat.findMany({ where: { cpptId }, orderBy: { versi: "desc" } });
}
