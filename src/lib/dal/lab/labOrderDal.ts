// labOrderDal — Prisma murni medicalrecord.LabOrder (+ LabOrderItem nested). Read filter
// deletedAt: null. Tanpa aturan bisnis. Terima `tx?`. Selaras resepDal.

import { db, type Tx } from "@/lib/db/prisma";
import type { JenisOrderLab } from "@/lib/schemas/lab/labOrder";

export interface CreateLabItemData {
  labTestId?: string | null;
  kodeTes: string;
  namaTes: string;
  kategori: string;
  waktuTunggu?: string | null;
  harga?: number | null;
}

export interface CreateLabOrderData {
  id?: string;
  kunjunganId: string;
  labKode?: string | null;
  labNama: string;
  catatan?: string | null;
  prioritas: string;
  status: string;
  penulis: string;
  penulisKontak?: string | null;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
  jenis?: JenisOrderLab;
  tambahanDariId?: string;
  pemintaId?: string;
  peminta?: string;
  caraMinta?: string;
  alat?: string;
  diterimaAt?: Date;
  diterimaOleh?: string | null;
  diterimaOlehPegawaiId?: string | null;
  items: CreateLabItemData[];
}

const withItems = { items: { orderBy: { createdAt: "asc" as const } } };

export function create(data: CreateLabOrderData, tx?: Tx) {
  const { items, ...header } = data;
  return db(tx).labOrder.create({
    data: { ...header, items: { create: items } },
    include: withItems,
  });
}

export function listByKunjungan(kunjunganId: string, tx?: Tx) {
  return db(tx).labOrder.findMany({
    where: { kunjunganId, deletedAt: null },
    include: withItems,
    orderBy: { createdAt: "desc" },
  });
}

export function listTambahan(tambahanDariId: string, tx?: Tx) {
  return db(tx).labOrder.findMany({
    where: { tambahanDariId, deletedAt: null },
    include: withItems,
    orderBy: { createdAt: "desc" },
  });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).labOrder.findUnique({ where: { id }, include: withItems });
}

const withKunjungan = {
  ...withItems,
  // Hasil terbaru saja (append-only latest wins) — ringkasan TAT & nilai kritis di worklist.
  results: {
    orderBy: { createdAt: "desc" as const },
    take: 1,
    select: {
      createdAt: true,
      analis: true,
      validatedAt: true,
      validator: true,
      criticalNotifs: true,
      values: { where: { flag: "C" }, select: { id: true } },
    },
  },
  kunjungan: {
    select: {
      unit: true,
      noKunjungan: true,
      dpjpId: true,
      pasien: { select: { noRm: true, nama: true, tanggalLahir: true, gender: true } },
    },
  },
};

/** Satu order + join kunjungan/pasien (detail Lab worklist). Filter deletedAt: null. */
export function findByIdWithKunjungan(id: string, tx?: Tx) {
  return db(tx).labOrder.findFirst({ where: { id, deletedAt: null }, include: withKunjungan });
}

/** Status yang masih dikerjakan Lab (worklist berjalan tak dibatasi tanggal). */
const STATUS_BERJALAN = ["Menunggu", "Diterima", "Sampel Diterima", "Dianalisa", "Divalidasi"];

export function listForLab(
  filter: { labKode?: string; status?: string; noRM?: string; selesaiSejak?: Date },
  tx?: Tx,
) {
  return db(tx).labOrder.findMany({
    where: {
      deletedAt: null,
      jenis: { not: "POCT" },
      // Worklist berjalan: belum selesai (kapan pun) ATAU berakhir sejak awal hari ini.
      ...(filter.selesaiSejak && !filter.status && !filter.noRM
        ? { OR: [{ status: { in: STATUS_BERJALAN } }, { updatedAt: { gte: filter.selesaiSejak } }] }
        : {}),
      ...(filter.labKode ? { labKode: filter.labKode } : {}),
      ...(filter.noRM ? { kunjungan: { pasien: { noRm: filter.noRM } } } : {}),
      // Status eksplisit → pakai. Riwayat pasien (noRM) → SEMUA status (termasuk Dibatalkan).
      // Worklist aktif (tanpa filter) → kecualikan order yang dibatalkan klinisi.
      ...(filter.status ? { status: filter.status } : filter.noRM ? {} : { status: { not: "Dibatalkan" } }),
    },
    include: withKunjungan,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

/** Transisi status ter-guard (atomik via where) — pindah hanya bila status ∈ `from`.
 *  Return count: 1 = berhasil, 0 = tak ada / status sudah lanjut (race). */
export async function transition(id: string, from: string[], to: string, tx?: Tx) {
  const r = await db(tx).labOrder.updateMany({
    where: { id, deletedAt: null, status: { in: from } },
    data: { status: to },
  });
  return r.count;
}

export interface ReceiveStamp {
  diterimaAt: Date;
  diterimaOleh: string;
  diterimaOlehPegawaiId: string | null;
}

/** Terima order — hanya saat "Menunggu" → "Diterima" (masuk worklist) + stamp penerima (sekali, ikut guard).
 *  Return count: 1 = berhasil, 0 = tak ada / status sudah lanjut. */
export async function receive(id: string, stamp: ReceiveStamp, tx?: Tx) {
  const r = await db(tx).labOrder.updateMany({
    where: { id, deletedAt: null, status: "Menunggu" },
    data: { status: "Diterima", ...stamp },
  });
  return r.count;
}

/** Batalkan order — hanya saat masih "Menunggu" (belum disentuh Lab). Atomic guard via where.
 *  Return count: 1 = berhasil, 0 = tak ada / status sudah lanjut (race). */
export async function cancel(id: string, kunjunganId: string, tx?: Tx) {
  const r = await db(tx).labOrder.updateMany({
    where: { id, kunjunganId, deletedAt: null, status: "Menunggu" },
    data: { status: "Dibatalkan" },
  });
  return r.count;
}

export async function softDelete(id: string, tx?: Tx) {
  const r = await db(tx).labOrder.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  return r.count;
}

export type LabOrderEntity = NonNullable<Awaited<ReturnType<typeof findById>>>;
export type LabOrderWorklistEntity = NonNullable<Awaited<ReturnType<typeof findByIdWithKunjungan>>>;
