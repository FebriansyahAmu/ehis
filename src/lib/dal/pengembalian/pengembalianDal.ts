import { db, type Tx } from "@/lib/db/prisma";

export interface CreateItemData {
  resepItemId: string;
  namaObat: string;
  satuan: string;
  isHAM: boolean;
  isNarPsi: boolean;
  jumlahDispensasi: number;
  jumlahKembalikan: number;
  kondisi: string;
  alasan: string;
}

export interface CreatePengembalianData {
  id?: string;
  kunjunganId: string;
  tanggal: string;
  catatan: string;
  perawatPenyerah: string;
  authorUserId: string;
  authorPegawaiId: string | null;
  items: CreateItemData[];
}

const denganItem = { items: { orderBy: { createdAt: "asc" as const } } };

const denganPasien = {
  ...denganItem,
  kunjungan: { select: { noKunjungan: true, ruanganId: true, pasien: { select: { noRm: true, nama: true } } } },
};

const MENUNGGU = { status: "Draft", deletedAt: null };

export type PengembalianEntity = NonNullable<Awaited<ReturnType<typeof findById>>>;
export type PengembalianMasukEntity = Awaited<ReturnType<typeof listMenunggu>>[number];

export function list(kunjunganId: string, tx?: Tx) {
  return db(tx).pengembalianObat.findMany({
    where: { kunjunganId, deletedAt: null },
    include: denganItem,
    orderBy: { createdAt: "desc" },
  });
}

export function listMenunggu(tx?: Tx) {
  return db(tx).pengembalianObat.findMany({ where: MENUNGGU, include: denganPasien, orderBy: { createdAt: "asc" }, take: 200 });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).pengembalianObat.findFirst({ where: { id, deletedAt: null }, include: denganItem });
}

export function create({ items, ...kepala }: CreatePengembalianData, tx?: Tx) {
  return db(tx).pengembalianObat.create({ data: { ...kepala, items: { create: items } }, include: denganItem });
}

export async function jumlahMasukStok(resepItemIds: string[], tx?: Tx): Promise<Map<string, number>> {
  const baris = await db(tx).pengembalianObatItem.groupBy({
    by: ["resepItemId"],
    where: { resepItemId: { in: resepItemIds }, dikreditkan: true, pengembalian: { deletedAt: null } },
    _sum: { jumlahDiterima: true },
  });
  return new Map(baris.flatMap((b) => (b.resepItemId ? [[b.resepItemId, b._sum.jumlahDiterima ?? 0] as const] : [])));
}

export interface PenerimaanData {
  apotekerPenerima: string;
  apotekerUserId: string;
  verifiedAt: Date;
  saksi: string | null;
  saksiPegawaiId: string | null;
  saksiBukti: string | null;
}

export async function terima(id: string, data: PenerimaanData, tx: Tx): Promise<number> {
  const { count } = await tx.pengembalianObat.updateMany({ where: { id, ...MENUNGGU }, data: { status: "Diverifikasi", ...data } });
  return count;
}

export function terimaItem(id: string, data: { jumlahDiterima: number; kondisiDiterima: string; dikreditkan: boolean }, tx: Tx) {
  return tx.pengembalianObatItem.update({ where: { id }, data });
}

export async function batalkan(id: string, tx?: Tx): Promise<number> {
  const { count } = await db(tx).pengembalianObat.updateMany({ where: { id, ...MENUNGGU }, data: { deletedAt: new Date() } });
  return count;
}

export function listObatDiserahkan(kunjunganId: string, tx?: Tx) {
  return db(tx).resepItem.findMany({
    where: { order: { kunjunganId, deletedAt: null, status: "Selesai" }, hentiSebelumSerah: false },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      kodeObat: true,
      namaObat: true,
      kategori: true,
      isHAM: true,
      jumlah: true,
      order: {
        select: { updatedAt: true, dispensings: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } } },
      },
    },
  });
}

export function listAsalObat(resepItemIds: string[], tx?: Tx) {
  return db(tx).resepItem.findMany({
    where: { id: { in: resepItemIds } },
    select: { id: true, kodeObat: true, resepOrderId: true, order: { select: { depoKode: true } } },
  });
}

export function listBatchDiserahkan(resepItemIds: string[], tx?: Tx) {
  return db(tx).resepDispensingBatch.findMany({
    where: { resepItemId: { in: resepItemIds } },
    orderBy: { createdAt: "asc" },
    select: { resepItemId: true, batchNo: true, kedaluwarsa: true, jumlah: true },
  });
}
