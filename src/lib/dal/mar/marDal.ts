import { db, type Tx } from "@/lib/db/prisma";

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
  sisa: string | null;
  sisaJumlah: number | null;
  sisaSatuan: string | null;
  sisaCara: string | null;
  catatan: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

export type MarEntryEntity = NonNullable<Awaited<ReturnType<typeof createEntry>>>;

/** Seluruh entri kunjungan, urut createdAt asc (reduksi latest-wins = Map overwrite di Service). */
export function listEntries(kunjunganId: string, tx?: Tx) {
  return db(tx).marEntry.findMany({
    where: { kunjunganId },
    orderBy: { createdAt: "asc" },
  });
}

export function entriTerakhir({ kunjunganId, resepItemId, tanggal, shift, jadwal }: DosisMar, tx?: Tx) {
  return db(tx).marEntry.findFirst({
    where: { kunjunganId, resepItemId, tanggal, shift, jadwal },
    orderBy: { createdAt: "desc" },
  });
}

export function findKiriman(id: string, kunjunganId: string, tx?: Tx) {
  return db(tx).marEntry.findFirst({ where: { id, kunjunganId } });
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
  return db(tx).marEntry.create({ data });
}
