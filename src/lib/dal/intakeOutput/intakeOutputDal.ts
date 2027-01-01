import { db, type Tx } from "@/lib/db/prisma";

interface Penulis {
  id?: string;
  kunjunganId: string;
  authorUserId: string | null;
  authorPegawaiId: string | null;
}

export interface CreateEntryData extends Penulis {
  kirimanId?: string;
  tipe: string;
  kategori: string;
  subKategori: string;
  volume: number;
  shift: string;
  catatan: string;
  waktu: Date;
  pencatat: string;
}

export interface BatalData {
  deletedAt: Date;
  deletedOleh: string;
  deletedUserId: string | null;
  alasanHapus: string;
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

export type EntryEntity = Awaited<ReturnType<typeof listEntries>>[number];
export type TargetEntity = NonNullable<Awaited<ReturnType<typeof latestTarget>>>;
export type IwlEntity = Awaited<ReturnType<typeof createIwl>>;

const milik = (id: string, kunjunganId: string) => ({ where: { id, kunjunganId } });
const serangkai = (kunjunganIds: readonly string[]) => ({ kunjunganId: { in: [...kunjunganIds] } });

export function listEntries(kunjunganIds: readonly string[], waktu?: { gte: Date; lt: Date }, tx?: Tx) {
  return db(tx).intakeOutput.findMany({
    where: { ...serangkai(kunjunganIds), waktu },
    orderBy: [{ waktu: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
}

export const findEntry = (id: string, kunjunganId: string, tx?: Tx) => db(tx).intakeOutput.findFirst(milik(id, kunjunganId));

export const entriKiriman = (kirimanId: string, kunjunganId: string, tx?: Tx) => db(tx).intakeOutput.findMany({ where: { kirimanId, kunjunganId } });

export function createEntries(data: CreateEntryData[], tx?: Tx) {
  return db(tx).intakeOutput.createManyAndReturn({ data });
}

export async function batalkanEntry(id: string, kunjunganId: string, data: BatalData, tx?: Tx): Promise<boolean> {
  const { count } = await db(tx).intakeOutput.updateMany({ where: { id, kunjunganId, deletedAt: null }, data });
  return count === 1;
}

export function latestTarget(kunjunganIds: readonly string[], sebelum?: Date, tx?: Tx) {
  return db(tx).intakeOutputTarget.findFirst({
    where: { ...serangkai(kunjunganIds), createdAt: { lt: sebelum } },
    orderBy: { createdAt: "desc" },
  });
}

export const targetKiriman = (id: string, kunjunganId: string, tx?: Tx) => db(tx).intakeOutputTarget.findFirst(milik(id, kunjunganId));

export function createTarget(data: CreateTargetData, tx?: Tx) {
  return db(tx).intakeOutputTarget.create({ data });
}

export function listIwl(kunjunganIds: readonly string[], tx?: Tx) {
  return db(tx).iwlManual.findMany({
    where: serangkai(kunjunganIds),
    orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
    distinct: ["tanggal"],
  });
}

export const iwlKiriman = (id: string, kunjunganId: string, tx?: Tx) => db(tx).iwlManual.findFirst(milik(id, kunjunganId));

export function createIwl(data: CreateIwlData, tx?: Tx) {
  return db(tx).iwlManual.create({ data });
}
