import { db, type Tx } from "@/lib/db/prisma";
import { RUTE_INFUS } from "@/lib/obat/lewatVena";
import type { BagianBatch } from "@/lib/inventory/bagiBatch";

export interface DosisMar {
  kunjunganId: string;
  resepItemId: string;
  tanggal: string;
  shift: string;
  jadwal: string;
}

export interface CreateMarEntryData extends DosisMar {
  id?: string;
  namaObat: string;
  dosis: string;
  rute: string;
  status: string;
  waktuPemberian?: string | null;
  perawat: string;
  perawat2: string;
  perawat2PegawaiId: string | null;
  perawat2Bukti: string | null;
  sumberObat: string | null;
  jumlah: number | null;
  tempatId: string | null;
  tempatNama: string | null;
  sisa: string | null;
  sisaJumlah: number | null;
  sisaSatuan: string | null;
  sisaCara: string | null;
  catatan: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

export type MarEntryEntity = NonNullable<Awaited<ReturnType<typeof createEntry>>>;

const cairanBerlaku = { where: { deletedAt: null }, select: { id: true, kunjunganId: true, volume: true, waktu: true }, take: 1 };
const denganBatch = { batch: { orderBy: { createdAt: "asc" as const }, select: { batchNo: true, kedaluwarsa: true } }, cairan: cairanBerlaku };

export function listEntries(kunjunganId: string, tx?: Tx) {
  return db(tx).marEntry.findMany({
    where: { kunjunganId },
    include: denganBatch,
    orderBy: { createdAt: "asc" },
  });
}

export function listDosis({ kunjunganId, resepItemId, jadwal }: Pick<DosisMar, "kunjunganId" | "resepItemId" | "jadwal">, tanggal: string[], tx?: Tx) {
  return db(tx).marEntry.findMany({
    where: { kunjunganId, resepItemId, jadwal, tanggal: { in: tanggal } },
    include: denganBatch,
    orderBy: { createdAt: "desc" },
  });
}

export function listInfus(kunjunganIds: readonly string[], tanggal: readonly string[], tx?: Tx) {
  return db(tx).marEntry.findMany({
    where: { kunjunganId: { in: [...kunjunganIds] }, rute: { in: [...RUTE_INFUS] }, tanggal: { in: [...tanggal] } },
    orderBy: { createdAt: "asc" },
    select: { id: true, resepItemId: true, namaObat: true, tanggal: true, shift: true, jadwal: true, status: true, waktuPemberian: true, cairan: cairanBerlaku },
  });
}

export type BarisInfus = Awaited<ReturnType<typeof listInfus>>[number];

export function findKiriman(id: string, kunjunganId: string, tx?: Tx) {
  return db(tx).marEntry.findFirst({ where: { id, kunjunganId }, include: denganBatch });
}

export async function itemDiberikan(kunjunganId: string, tx?: Tx): Promise<Set<string>> {
  const terakhir = await db(tx).marEntry.findMany({
    where: { kunjunganId },
    orderBy: { createdAt: "desc" },
    distinct: ["resepItemId", "tanggal", "shift", "jadwal"],
    select: { resepItemId: true, status: true },
  });
  return new Set(terakhir.filter((e) => e.status === "Diberikan").map((e) => e.resepItemId));
}

export function createEntry(data: CreateMarEntryData, tx?: Tx) {
  return db(tx).marEntry.create({ data, include: denganBatch });
}

export function createBatch(marEntryId: string, bagian: readonly BagianBatch[], tx: Tx) {
  return tx.marEntryBatch.createMany({
    data: bagian.map(({ kedaluwarsa, ...b }) => ({ ...b, marEntryId, kedaluwarsa: kedaluwarsa ? new Date(kedaluwarsa) : null })),
  });
}
