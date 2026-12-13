// giziNutrisiDal — Prisma murni medicalrecord.GiziInstruksi / GiziAsuhan / GiziAsupan.
// Tanpa aturan bisnis; terima `tx?`. Lihat giziNutrisiService untuk invarian.

import { db, type Tx } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";

// ── Instruksi diet ───────────────────────────────────────────────────────────
export interface CreateInstruksiData {
  kunjunganId: string;
  waktuMulai: Date;
  puasa: boolean;
  alasanPuasa: string | null;
  jenisDiet: string[];
  jenisDietLain: string | null;
  bentuk: string | null;
  rute: string;
  enteral: Prisma.InputJsonValue | null;
  frekuensiUtama: number;
  frekuensiSelingan: number;
  target: Prisma.InputJsonValue;
  pantangan: string | null;
  instruksi: string | null;
  pemberi: string;
  pemberiProfesi: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

export type InstruksiEntity = NonNullable<Awaited<ReturnType<typeof findInstruksi>>>;

export function listInstruksi(kunjunganId: string, tx?: Tx) {
  return db(tx).giziInstruksi.findMany({ where: { kunjunganId }, orderBy: { createdAt: "desc" }, take: 200 });
}

export function findInstruksi(id: string, tx?: Tx) {
  return db(tx).giziInstruksi.findUnique({ where: { id } });
}

/** Tutup instruksi yang masih berlaku (berakhir_at NULL) — dipakai saat instruksi baru dibuat. */
export async function tutupAktif(kunjunganId: string, waktu: Date, tx?: Tx) {
  const r = await db(tx).giziInstruksi.updateMany({
    where: { kunjunganId, berakhirAt: null },
    data: { berakhirAt: waktu, statusAkhir: "diganti" },
  });
  return r.count;
}

export function createInstruksi(data: CreateInstruksiData, tx?: Tx) {
  const { enteral, ...rest } = data;
  return db(tx).giziInstruksi.create({
    data: { ...rest, ...(enteral === null ? {} : { enteral }) },
  });
}

/** Hentikan sekali — hanya bila masih berlaku. Mengembalikan jumlah baris (0 = sudah berakhir). */
export async function hentikan(id: string, data: { waktu: Date; alasan: string; oleh: string }, tx?: Tx) {
  const r = await db(tx).giziInstruksi.updateMany({
    where: { id, berakhirAt: null },
    data: { berakhirAt: data.waktu, statusAkhir: "dihentikan", alasanHenti: data.alasan, dihentikanOleh: data.oleh },
  });
  return r.count;
}

// ── Asuhan gizi ──────────────────────────────────────────────────────────────
export interface CreateAsuhanData {
  kunjunganId: string;
  waktu: Date;
  data: Prisma.InputJsonValue;
  malnutrisi: boolean;
  keparahan: string | null;
  petugas: string;
  petugasProfesi: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

export type AsuhanEntity = Awaited<ReturnType<typeof createAsuhan>>;

export function listAsuhan(kunjunganId: string, tx?: Tx) {
  return db(tx).giziAsuhan.findMany({ where: { kunjunganId }, orderBy: [{ waktu: "desc" }, { createdAt: "desc" }], take: 100 });
}

export function createAsuhan(data: CreateAsuhanData, tx?: Tx) {
  return db(tx).giziAsuhan.create({ data });
}

// ── Asupan makan ─────────────────────────────────────────────────────────────
export interface CreateAsupanData {
  kunjunganId: string;
  tanggal: string;
  waktuMakan: string;
  persen: number;
  alasan: string[];
  catatan: string | null;
  pencatat: string;
  authorUserId?: string | null;
  authorPegawaiId?: string | null;
}

export type AsupanEntity = Awaited<ReturnType<typeof createAsupan>>;

/** Terbaru per (tanggal, waktu_makan) — DISTINCT ON lewat Prisma `distinct` + urutan createdAt desc. */
export function listAsupanTerbaru(kunjunganId: string, tx?: Tx) {
  return db(tx).giziAsupan.findMany({
    where: { kunjunganId, deletedAt: null },
    orderBy: [{ tanggal: "asc" }, { waktuMakan: "asc" }, { createdAt: "desc" }],
    distinct: ["tanggal", "waktuMakan"],
  });
}

export function createAsupan(data: CreateAsupanData, tx?: Tx) {
  return db(tx).giziAsupan.create({ data });
}

export async function hapusSlot(kunjunganId: string, tanggal: string, waktuMakan: string, tx?: Tx) {
  const r = await db(tx).giziAsupan.updateMany({
    where: { kunjunganId, tanggal, waktuMakan, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  return r.count;
}
