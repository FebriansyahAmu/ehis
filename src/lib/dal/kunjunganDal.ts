// kunjunganDal — akses Prisma MURNI domain encounter (FLOWS §2 · BACKEND-ENCOUNTER §4.1).
// Tak ada aturan bisnis. Terima `tx?` (transaksi dimiliki Service/use-case). Soft-delete
// difilter default. Enum di-ketik sebagai string-union lokal (DAL tetap "loose", tak
// bergantung tipe Prisma generated — selaras patientDal).

import type { Prisma } from "@/generated/prisma/client";
import { SEBELUM_POLI } from "@/lib/antrean/aturan/alur";
import { db, type Tx } from "@/lib/db/prisma";
import { AREA_INAP, type AreaRawat } from "@/lib/kunjungan/areaRawat";
import type { KelasRawat } from "@/lib/ruangan/jenisRuangan";
import { hadirAtauBookingSejak, SUDAH_HADIR } from "./kunjungan/saringBooking";

type KunjunganUnit = "IGD" | "RawatJalan" | "RawatInap";
type KunjunganStatus =
  | "Registered" | "Queued" | "InService" | "Completed" | "Closed" | "Billed" | "Claimed" | "Cancelled";
type CallState = "Idle" | "Dipanggil";
type TipePenjamin = "Umum" | "BPJS_Non_PBI" | "BPJS_PBI" | "Asuransi" | "Jamkesda";

// ── Bentuk data create (nilai sudah dinormalisasi Service) ──
export interface CreateKunjunganData {
  patientId: string;
  unit: KunjunganUnit;
  areaRawat: AreaRawat;
  status: KunjunganStatus;
  noKunjungan: string;
  noPendaftaran?: string;
  waktuKunjungan: Date;
  antreanKodebooking?: string;
  dpjpId?: string;
  ruanganId?: string;
  poli?: string;
  kelas?: KelasRawat;
  kelasHak?: KelasRawat;
  titipan?: boolean;
  titipanAlasan?: string;
  bedId?: string;
  triaseLevel?: number;
  caraDatang?: string;
  asalMasuk?: string;
  caraMasuk?: string;
  keluhan?: string;
  diagnosaMasuk?: string;
  kodeIcdMasuk?: string;
  penjaminTipe: TipePenjamin;
  penjaminId?: string;
  dilayaniAt?: Date;
  paketLayananId?: string; // RJ — paket layanan terpilih (soft-ref master.PaketLayanan)
}

export interface UpdateStatusPatch {
  status: KunjunganStatus;
  lockedAt?: Date | null; // null = batal-selesai (reopen) → buka kunci
  selesaiAt?: Date | null; // waktu selesai efektif (boleh di-set ulang; null = reopen "perbaikan menyeluruh")
  selesaiPertamaAt?: Date; // waktu selesai pertama (immutable, di-set sekali)
  disposisi?: string; // pointer jenis disposisi terbaru
  alasanReopen?: string | null; // alasan batal-selesai
  alasanBatal?: string | null; // alasan pembatalan kunjungan (Batalkan Kunjungan)
  callState?: CallState;
  recallCount?: number;
  invoiceId?: string;
  bedId?: string; // di-set saat receive (IGD) — pointer cache bed yang ditempati
  dilayaniAt?: Date; // di-set SEKALI saat receive pertama (FHIR Encounter in-progress)
}

const NOMOR_ANTREAN = {
  select: {
    kodebooking: true,
    status: true,
    awalan: true,
    angka: true,
    poliAwalan: true,
    poliAngka: true,
    farmasiAngka: true,
  },
} as const;

// Read DETAIL: pasien ringkas (+ gender/tglLahir utk cetak SEP) + artefak BPJS penuh (1:1).
const detailInclude = {
  pasien: { select: { id: true, noRm: true, nama: true, gender: true, tanggalLahir: true } },
  rujukan: true,
  sep: true,
  antrean: NOMOR_ANTREAN,
} as const;

// Read LIST/worklist: pasien ringkas (+ gender/tglLahir utk kartu board) + ringkasan
// SEP (noSep/status badge). Hindari over-fetch seluruh kolom SEP + rujukan per baris.
const listInclude = {
  pasien: { select: { id: true, noRm: true, nama: true, gender: true, tanggalLahir: true } },
  sep: { select: { id: true, noSep: true, status: true } },
  antrean: NOMOR_ANTREAN,
} as const;

export type KunjunganEntity = Awaited<ReturnType<typeof findById>>;
export type KunjunganListEntity = Awaited<ReturnType<typeof listByUnitStatus>>["items"][number];

// ── noKunjungan sequence (atomik, anti-race) ─────────────────────────────────--
export async function nextNoKunjunganSeq(tx?: Tx): Promise<number> {
  const rows = await db(tx).$queryRaw<{ nextval: bigint }[]>`SELECT nextval('"encounter"."no_kunjungan_seq"')`;
  return Number(rows[0].nextval);
}

// ── Create ───────────────────────────────────────────────────────────────────
export function create(data: CreateKunjunganData, tx?: Tx) {
  return db(tx).kunjungan.create({ data, include: detailInclude });
}

// ── Reads (soft-delete difilter) ──────────────────────────────────────────────
export function findById(id: string, tx?: Tx) {
  return db(tx).kunjungan.findFirst({ where: { id, deletedAt: null }, include: detailInclude });
}

export async function kunci(id: string, tx?: Tx): Promise<KunjunganStatus | null> {
  const [baris] = await db(tx).$queryRaw<{ status: KunjunganStatus }[]>`
    SELECT status::text AS status FROM encounter.kunjungan
    WHERE id = ${id}::uuid AND deleted_at IS NULL
    FOR NO KEY UPDATE`;
  return baris?.status ?? null;
}

export function findByKodebooking(kodebooking: string, tx?: Tx) {
  return db(tx).kunjungan.findFirst({ where: { antreanKodebooking: kodebooking, deletedAt: null }, include: detailInclude });
}

// Status "aktif" = belum tuntas (belum Completed/Cancelled/Closed/Billed/Claimed).
const ACTIVE_KUNJUNGAN_STATUS: KunjunganStatus[] = ["Registered", "Queued", "InService"];

const BELUM_DIADMISI: Prisma.KunjunganWhereInput = {
  unit: "IGD",
  areaRawat: { in: [...AREA_INAP] },
  OR: [
    { status: "InService" },
    {
      status: "Completed",
      bedAllocations: { some: { status: "Occupied" } },
      spriRiwayat: { none: { status: { in: ["MenungguRef", "Terbit"] }, deletedAt: null } },
    },
  ],
};

export interface RentangBentrok {
  dari?: Date;
  sampai: Date;
  bookingSejak?: Date;
}

const SUDAH_DARI_ADMISI: Prisma.KunjunganWhereInput = {
  OR: [{ antreanKodebooking: null }, { antrean: { status: { notIn: [...SEBELUM_POLI] } } }],
};

export function findActiveByPatient(patientId: string, { dari, sampai, bookingSejak }: RentangBentrok, tx?: Tx) {
  return db(tx).kunjungan.findFirst({
    where: {
      patientId,
      deletedAt: null,
      status: { in: ACTIVE_KUNJUNGAN_STATUS },
      waktuKunjungan: { gte: dari, lte: sampai },
      ...(bookingSejak ? hadirAtauBookingSejak(bookingSejak) : SUDAH_HADIR),
    },
    select: { id: true, noKunjungan: true, unit: true, status: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function pernahBerkunjung(patientId: string, tx?: Tx): Promise<boolean> {
  const kunjungan = await db(tx).kunjungan.findFirst({
    where: { patientId, deletedAt: null, status: { not: "Cancelled" }, ...SUDAH_HADIR },
    select: { id: true },
  });
  return kunjungan !== null;
}

export async function listByUnitStatus(
  params: { unit?: KunjunganUnit; units?: KunjunganUnit[]; status?: KunjunganStatus[]; patientId?: string; dari?: Date; sampai?: Date; ditutupSejak?: Date; sudahDariAdmisi?: boolean; belumDiadmisi?: boolean; terlamaDulu?: boolean; cursor?: string; limit: number },
  tx?: Tx,
) {
  const { unit, units, status, patientId, dari, sampai, ditutupSejak, sudahDariAdmisi, belumDiadmisi, terlamaDulu, cursor, limit } = params;
  const periode: Prisma.KunjunganWhereInput = dari || sampai ? { waktuKunjungan: { gte: dari, lte: sampai } } : {};
  const rows = await db(tx).kunjungan.findMany({
    where: {
      deletedAt: null,
      // `units` (ABAC unit-scope) menang & di-irisan bila keduanya ada.
      ...(units ? { unit: { in: units } } : unit ? { unit } : {}),
      ...(patientId ? { patientId } : {}),
      ...(status && status.length ? { status: { in: status } } : {}),
      AND: [
        ditutupSejak ? { OR: [periode, { lockedAt: { gte: ditutupSejak } }] } : periode,
        sudahDariAdmisi ? SUDAH_DARI_ADMISI : {},
        belumDiadmisi ? BELUM_DIADMISI : {},
      ],
    },
    include: listInclude,
    orderBy: terlamaDulu ? [{ waktuKunjungan: "asc" }, { id: "asc" }] : [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1, // +1 → deteksi halaman berikutnya
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

// ── Update status (version guard — optimistic concurrency, FLOWS §7) ──────────
/** Update bila version cocok; bump version. Mengembalikan count (0 = stale). */
export async function updateStatus(
  id: string,
  expectedVersion: number,
  patch: UpdateStatusPatch,
  tx?: Tx,
): Promise<number> {
  const res = await db(tx).kunjungan.updateMany({
    where: { id, version: expectedVersion, deletedAt: null },
    data: { ...patch, version: { increment: 1 } },
  });
  return res.count;
}

export async function catatHadir(id: string, waktuKunjungan: Date, tx: Tx): Promise<void> {
  await tx.kunjungan.updateMany({ where: { id, deletedAt: null }, data: { waktuKunjungan } });
}

// ── Sync triase cache (denormalisasi dari medicalrecord.Triase terbaru) ────────
/** Set kunjungan.triaseLevel (Int 1..4) — cache pointer ke pengkajian triase terbaru.
 *  Tanpa version guard: monotonic cache, sumber kebenaran = baris medicalrecord.Triase. */
export async function setTriaseLevel(id: string, triaseLevel: number, tx?: Tx): Promise<number> {
  const res = await db(tx).kunjungan.updateMany({
    where: { id, deletedAt: null },
    data: { triaseLevel },
  });
  return res.count;
}

// ── Set/lepas Paket Layanan kunjungan (tab Ubah Paket) ────────────────────────
/** Set `paketLayananId` (null = lepas paket). Tanpa version guard (pointer administratif;
 *  billing memproyeksikan charge dari nilai ini). Filter soft-delete. */
export async function setPaketLayanan(id: string, paketLayananId: string | null, tx?: Tx): Promise<number> {
  const res = await db(tx).kunjungan.updateMany({
    where: { id, deletedAt: null },
    data: { paketLayananId },
  });
  return res.count;
}

// ── Ganti penjamin kunjungan (Ubah Penjamin) ─────────────────────────────────
export interface UpdateLokasiPatch {
  areaRawat: AreaRawat;
  ruanganId: string;
  bedId: string | null;
  /** RI — kelas kamar baru (placement). undefined = tidak diubah (IGD). */
  kelas?: KelasRawat;
}

/** Pindahkan pointer lokasi (mutasi selesai). Pointer cache — TANPA bump version (lihat setTriaseLevel). */
export async function updateLokasi(id: string, patch: UpdateLokasiPatch, tx?: Tx): Promise<number> {
  const res = await db(tx).kunjungan.updateMany({
    where: { id, deletedAt: null },
    data: {
      areaRawat: patch.areaRawat,
      ruanganId: patch.ruanganId,
      bedId: patch.bedId,
      ...(patch.kelas ? { kelas: patch.kelas } : {}),
    },
  });
  return res.count;
}

export async function gantiBed(id: string, bedId: string, tx?: Tx): Promise<void> {
  await db(tx).kunjungan.updateMany({ where: { id, deletedAt: null }, data: { bedId } });
}

export interface UpdatePenjaminPatch {
  penjaminTipe: TipePenjamin;
  penjaminId?: string | null;
  diagnosaMasuk?: string;
  kodeIcdMasuk?: string;
}
/** Update field penjamin kunjungan. Tanpa version guard (perubahan administratif,
 *  bukan lifecycle worklist). Filter soft-delete. */
export async function updatePenjamin(id: string, patch: UpdatePenjaminPatch, tx?: Tx): Promise<number> {
  const res = await db(tx).kunjungan.updateMany({
    where: { id, deletedAt: null },
    data: patch,
  });
  return res.count;
}

// ── Soft-delete ────────────────────────────────────────────────────────────---
export function softDelete(id: string, when: Date, tx?: Tx) {
  return db(tx).kunjungan.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: when } });
}
