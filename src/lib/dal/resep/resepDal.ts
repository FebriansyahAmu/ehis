// resepDal — Prisma murni medicalrecord.ResepOrder (+ ResepItem nested). Read filter
// deletedAt: null. Tanpa aturan bisnis. Terima `tx?`. Selaras tindakanMedisDal.

import { RESEP_BERJALAN, type AsalObat } from "@/lib/antrean/aturan/farmasi";
import { db, type Tx } from "@/lib/db/prisma";
import { Prisma } from "@/generated/prisma/client";

type Json = Prisma.InputJsonValue;

/** Kolom Json NULLABLE: null/undefined → SQL NULL (Prisma.DbNull), bukan literal null. */
function jsonOrDbNull(v: Json | null | undefined): Json | typeof Prisma.DbNull {
  return v == null ? Prisma.DbNull : v;
}

export interface CreateResepItemData {
  kodeObat: string;
  namaObat: string;
  bzaKode?: string | null;
  dosis?: string | null;
  dosisSekali?: string | null;
  signa?: string | null;
  jumlah: number;
  rute?: string | null;
  aturanPakai?: string | null;
  kategori: string;
  durasiHari: number;
  keterangan?: string | null;
  isHAM: boolean;
  harga?: number | null;
}

export interface CreateResepOrderData {
  id?: string;
  kunjunganId: string;
  depoKode?: string | null;
  depoNama: string;
  catatan?: string | null;
  kondisiGinjal?: string | null;
  kondisiMenyusui?: string | null;
  kondisiKehamilan?: string | null;
  prioritas: string;
  status: string;
  isObatPulang?: boolean;
  penulis: string;
  penulisKontak?: string | null;
  tteToken?: string | null;
  tteSignedBy?: string | null;
  tteSignedAt?: Date | null;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
  items: CreateResepItemData[];
}

const denganInstruksi = {
  orderBy: { createdAt: "asc" as const },
  include: { instruksi: { orderBy: { createdAt: "asc" as const } } },
};

const withItems = {
  items: denganInstruksi,
  kunjungan: { select: { unit: true, areaRawat: true } },
};

export function create(data: CreateResepOrderData, tx?: Tx) {
  const { items, ...header } = data;
  return db(tx).resepOrder.create({
    data: { ...header, items: { create: items } },
    include: withItems,
  });
}

export function listByKunjungan(kunjunganId: string, tx?: Tx) {
  return db(tx).resepOrder.findMany({
    where: { kunjunganId, deletedAt: null },
    include: withItems,
    orderBy: { createdAt: "desc" },
  });
}

export async function listStatusByKunjungan(kunjunganId: string, tx?: Tx): Promise<string[]> {
  const baris = await db(tx).resepOrder.findMany({
    where: { kunjunganId, deletedAt: null },
    select: { status: true },
  });
  return baris.map((b) => b.status);
}

export function listBerjalan(kunjunganId: string, tx?: Tx): Promise<AsalObat[]> {
  return db(tx).resepOrder.findMany({
    where: { kunjunganId, deletedAt: null, status: { in: [...RESEP_BERJALAN] } },
    select: { status: true, depoKode: true, depoNama: true },
    orderBy: { createdAt: "asc" },
  });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).resepOrder.findUnique({ where: { id }, include: withItems });
}

export function listUntukMar(kunjunganId: string, tx?: Tx) {
  return db(tx).resepOrder.findMany({
    where: { kunjunganId, deletedAt: null, isObatPulang: false },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      items: denganInstruksi,
      telaahs: { orderBy: { createdAt: "desc" }, take: 1, select: { hasil: true, apoteker: true, alasanKembali: true, createdAt: true } },
      dispensings: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
    },
  });
}

const latestTelaah = { telaahs: { orderBy: { createdAt: "desc" as const }, take: 1 } };
const latestDispensing = {
  dispensings: { orderBy: { createdAt: "desc" as const }, take: 1, include: { batch: { orderBy: { createdAt: "asc" as const } } } },
};

const withKunjungan = {
  ...withItems,
  ...latestTelaah,
  ...latestDispensing,
  kunjungan: {
    select: {
      unit: true,
      areaRawat: true,
      noKunjungan: true,
      patientId: true,
      ruanganId: true,
      pasien: { select: { noRm: true, nama: true, tanggalLahir: true, gender: true } },
    },
  },
};

/** Satu order + join kunjungan/pasien (detail Farmasi worklist). Filter deletedAt: null. */
export function findByIdWithKunjungan(id: string, tx?: Tx) {
  return db(tx).resepOrder.findFirst({ where: { id, deletedAt: null }, include: withKunjungan });
}

/** Status yang masih dikerjakan Farmasi (worklist berjalan tak dibatasi tanggal). */
const STATUS_BERJALAN = ["Menunggu", "Diterima", "Ditelaah", "Siap Diserahkan"];

export function listForFarmasi(
  filter: { depoKode?: string; status?: string; noRM?: string; selesaiSejak?: Date },
  tx?: Tx,
) {
  return db(tx).resepOrder.findMany({
    where: {
      deletedAt: null,
      // Worklist berjalan: belum selesai (kapan pun) ATAU berakhir sejak awal hari ini.
      ...(filter.selesaiSejak && !filter.status && !filter.noRM
        ? { OR: [{ status: { in: STATUS_BERJALAN } }, { updatedAt: { gte: filter.selesaiSejak } }] }
        : {}),
      ...(filter.depoKode ? { depoKode: filter.depoKode } : {}),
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
  const r = await db(tx).resepOrder.updateMany({
    where: { id, deletedAt: null, status: { in: from } },
    data: { status: to },
  });
  return r.count;
}

/** Terima order — hanya saat "Menunggu" (non-Poli) → "Diterima" (masuk worklist). Atomic guard.
 *  Return count: 1 = berhasil, 0 = tak ada / status sudah lanjut. */
export async function receive(id: string, tx?: Tx) {
  const r = await db(tx).resepOrder.updateMany({
    where: { id, deletedAt: null, status: "Menunggu" },
    data: { status: "Diterima" },
  });
  return r.count;
}

export async function cancel(id: string, kunjunganId: string, dari: string[], tx?: Tx) {
  const r = await db(tx).resepOrder.updateMany({
    where: { id, kunjunganId, deletedAt: null, status: { in: dari } },
    data: { status: "Dibatalkan" },
  });
  return r.count;
}

export async function kunci(id: string, kunjunganId: string, tx: Tx) {
  await tx.$queryRaw`
    SELECT id FROM medicalrecord.resep_order
    WHERE id = ${id}::uuid AND kunjungan_id = ${kunjunganId}::uuid
    FOR NO KEY UPDATE`;
  return tx.resepOrder.findFirst({ where: { id, kunjunganId, deletedAt: null }, include: withItems });
}

export interface HentiItemData {
  dihentikanAt: Date;
  dihentikanOleh: string;
  dihentikanUserId: string;
  dihentikanPegawaiId: string | null;
  alasanHenti: string;
  catatanHenti: string | null;
  hentiSebelumSerah: boolean;
}

export async function hentikanItem(itemId: string, data: HentiItemData, tx: Tx) {
  const { count } = await tx.resepItem.updateMany({ where: { id: itemId, dihentikanAt: null }, data });
  return count;
}

export interface CreateInstruksiData {
  id?: string;
  kunjunganId: string;
  resepItemId: string;
  jenis: "Henti" | "Lanjut";
  berlakuSampai?: Date | null;
  sumber: string;
  dokter: string;
  dokterPegawaiId: string | null;
  pencatat: string;
  authorUserId: string;
  authorPegawaiId: string | null;
  dikonfirmasiAt: Date | null;
  dikonfirmasiUserId: string | null;
}

export function createInstruksi(data: CreateInstruksiData, tx: Tx) {
  return tx.resepItemInstruksi.create({ data });
}

export async function findResepIdByItem(itemId: string, tx?: Tx): Promise<string | null> {
  const item = await db(tx).resepItem.findUnique({ where: { id: itemId }, select: { resepOrderId: true } });
  return item?.resepOrderId ?? null;
}

export function findInstruksi(id: string, kunjunganId: string, tx?: Tx) {
  return db(tx).resepItemInstruksi.findFirst({ where: { id, kunjunganId } });
}

export async function konfirmasiInstruksi(id: string, dikonfirmasiAt: Date, dikonfirmasiUserId: string, tx?: Tx) {
  const { count } = await db(tx).resepItemInstruksi.updateMany({
    where: { id, dikonfirmasiAt: null },
    data: { dikonfirmasiAt, dikonfirmasiUserId },
  });
  return count;
}

export async function softDelete(id: string, tx?: Tx) {
  const r = await db(tx).resepOrder.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  return r.count;
}

// ── Telaah resep (append-only) ────────────────────────────────────────────────
export interface CreateResepTelaahData {
  id?: string;
  resepOrderId: string;
  kunjunganId: string;
  hasil: string;
  alasanKembali?: string | null;
  catatan?: string | null;
  lulusAdministrasi: boolean;
  lulusFarmasetik: boolean;
  lulusKlinis: boolean;
  answers: unknown; // {administrasi,farmasetik,klinis} → cast ke Json di boundary
  substitusi?: unknown | null;
  justifikasiNonFormularium?: unknown | null;
  lasaKonfirmasi?: boolean | null;
  alergi?: unknown;
  alasanAlergi?: string | null;
  fungsiGinjal?: unknown;
  apoteker: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

export function createTelaah(data: CreateResepTelaahData, tx?: Tx) {
  const { answers, substitusi, justifikasiNonFormularium, alergi, fungsiGinjal, ...rest } = data;
  return db(tx).resepTelaah.create({
    data: {
      ...rest,
      answers: (answers ?? {}) as Json,
      substitusi: jsonOrDbNull(substitusi as Json | null | undefined),
      justifikasiNonFormularium: jsonOrDbNull(justifikasiNonFormularium as Json | null | undefined),
      alergi: jsonOrDbNull(alergi as Json | null | undefined),
      fungsiGinjal: jsonOrDbNull(fungsiGinjal as Json | null | undefined),
    },
  });
}

// ── Dispensing & serah (append-only) ──────────────────────────────────────────
export interface CreateResepDispensingData {
  id?: string;
  resepOrderId: string;
  kunjunganId: string;
  edukasi: string[];
  semuaLabelDicetak: boolean;
  lasaKonfirmasi?: boolean | null;
  petugas2Nar?: string | null;
  petugas2NarPegawaiId?: string | null;
  petugas2NarProfesi?: string | null;
  petugas2NarBukti?: string | null;
  narDoubleCheck?: boolean | null;
  penerimaJenis: string;
  penerimaNama: string;
  penerimaHubungan?: string | null;
  penerimaPegawaiId?: string | null;
  penerimaBukti?: string | null;
  apoteker: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
  batch: { resepItemId: string; batchId: string | null; batchNo: string; kedaluwarsa: Date | null; jumlah: number }[];
}

export function createDispensing({ batch, ...data }: CreateResepDispensingData, tx?: Tx) {
  return db(tx).resepDispensing.create({ data: { ...data, batch: { create: batch } } });
}

const PEMILIK = { authorUserId: true } as const;

export function findKirimanTelaah(id: string, resepOrderId: string) {
  return db().resepTelaah.findFirst({ where: { id, resepOrderId }, select: PEMILIK });
}

export function findKirimanDispensing(id: string, resepOrderId: string) {
  return db().resepDispensing.findFirst({ where: { id, resepOrderId }, select: PEMILIK });
}

export type InstruksiEntity = NonNullable<Awaited<ReturnType<typeof findInstruksi>>>;
export type ResepOrderEntity = NonNullable<Awaited<ReturnType<typeof findById>>>;
export type ResepOrderFarmasiEntity = NonNullable<Awaited<ReturnType<typeof findByIdWithKunjungan>>>;
export type ResepTelaahEntity = ResepOrderFarmasiEntity["telaahs"][number];
export type ResepDispensingEntity = ResepOrderFarmasiEntity["dispensings"][number];
