import { db, type Tx } from "@/lib/db/prisma";

interface Penulis {
  id?: string;
  kunjunganId: string;
  authorUserId: string | null;
  authorPegawaiId: string | null;
}

export interface CreateEntryData extends Penulis {
  tipe: string;
  kategori: string;
  subKategori: string;
  volume: number;
  shift: string;
  catatan: string;
  waktu: Date;
  pencatat: string;
}

export interface CreateTargetData extends Penulis {
  restriksiIntake: number | null;
  targetBalance: number | null;
  catatan: string;
  updatedBy: string;
}

export interface CreateIwlData extends Penulis {
  tanggal: string;
  volume: number | null;
  pencatat: string;
}

export type EntryEntity = NonNullable<Awaited<ReturnType<typeof findEntryById>>>;
export type TargetEntity = NonNullable<Awaited<ReturnType<typeof latestTarget>>>;
export type IwlEntity = Awaited<ReturnType<typeof createIwl>>;

const milik = (id: string, kunjunganId: string) => ({ where: { id, kunjunganId } });

export function listEntries(kunjunganId: string, tx?: Tx) {
  return db(tx).intakeOutput.findMany({
    where: { kunjunganId, deletedAt: null },
    orderBy: [{ waktu: "asc" }, { createdAt: "asc" }],
  });
}

export function findEntryById(id: string, tx?: Tx) {
  return db(tx).intakeOutput.findUnique({ where: { id } });
}

export const entriKiriman = (id: string, kunjunganId: string, tx?: Tx) => db(tx).intakeOutput.findFirst(milik(id, kunjunganId));

export function createEntry(data: CreateEntryData, tx?: Tx) {
  return db(tx).intakeOutput.create({ data });
}

export async function softDeleteEntry(id: string, tx?: Tx) {
  const r = await db(tx).intakeOutput.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  return r.count;
}

export function latestTarget(kunjunganId: string, tx?: Tx) {
  return db(tx).intakeOutputTarget.findFirst({
    where: { kunjunganId },
    orderBy: { createdAt: "desc" },
  });
}

export const targetKiriman = (id: string, kunjunganId: string, tx?: Tx) => db(tx).intakeOutputTarget.findFirst(milik(id, kunjunganId));

export function createTarget(data: CreateTargetData, tx?: Tx) {
  return db(tx).intakeOutputTarget.create({ data });
}

export function listIwl(kunjunganId: string, tx?: Tx) {
  return db(tx).iwlManual.findMany({
    where: { kunjunganId },
    orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
    distinct: ["tanggal"],
  });
}

export const iwlKiriman = (id: string, kunjunganId: string, tx?: Tx) => db(tx).iwlManual.findFirst(milik(id, kunjunganId));

export function createIwl(data: CreateIwlData, tx?: Tx) {
  return db(tx).iwlManual.create({ data });
}
