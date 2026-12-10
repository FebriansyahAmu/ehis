// klaimDal — akses tabel schema `eklaim` (C-S01–C-S06). Tanpa aturan bisnis; penjaga versi
// (optimistic concurrency) lewat updateMany WHERE version = expected → count 0 = bentrok.

import { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";

/** Ubah header — `galat` = objek GalatEklaimDTO / null (dikosongkan → SQL NULL). */
export type UbahKlaim = Omit<Prisma.KlaimUpdateManyMutationInput, "galat" | "version"> & { galat?: object | null };

function keData(d: UbahKlaim): Prisma.KlaimUpdateManyMutationInput {
  const { galat, ...rest } = d;
  if (galat === undefined) return rest;
  return { ...rest, galat: galat === null ? Prisma.DbNull : (galat as Prisma.InputJsonValue) };
}

export const klaimInclude = {
  kunjungan: { where: { deletedAt: null }, select: { kunjunganId: true, peran: true } },
} satisfies Prisma.KlaimInclude;

export type KlaimRow = Prisma.KlaimGetPayload<{ include: typeof klaimInclude }>;

export interface BuatKlaimData {
  /** Dibuat lebih dulu (uuidv7) agar audit panggilan E-Klaim sebelum insert sudah tertaut. */
  id: string;
  noSep: string;
  kunjunganUtamaId: string;
  patientId: string;
  jenisRawat: string;
  kelasHak: string;
  /** Mode konektor saat dibuat (mock | dev | prod) — klaim hanya dikenal instance itu. */
  mode: string;
  /** Acuan periode (bulan layanan) = tanggal pulang (masuk bila belum pulang) yang dikirim ke E-Klaim. */
  periodeAt: Date;
  eklaimPatientId: string | null;
  eklaimAdmissionId: string | null;
  hospitalAdmissionId: string | null;
  createdBy: string;
  authorUserId: string | null;
  koderNama: string;
  koderUserId: string | null;
}

export function create(data: BuatKlaimData, anggota: { kunjunganId: string; peran: string }[], tx?: Tx) {
  return db(tx).klaim.create({
    data: { ...data, kunjungan: { create: anggota } },
    include: klaimInclude,
  });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).klaim.findFirst({ where: { id, deletedAt: null }, include: klaimInclude });
}

export function findHidupByNoSep(noSep: string, tx?: Tx) {
  return db(tx).klaim.findFirst({ where: { noSep, deletedAt: null }, include: klaimInclude });
}

export function listHidup(opts: { q?: string; kunjunganId?: string; periode?: { dari: Date; sampai: Date }; limit: number }) {
  const q = opts.q?.trim();
  return db().klaim.findMany({
    where: {
      deletedAt: null,
      ...(opts.kunjunganId ? { kunjungan: { some: { kunjunganId: opts.kunjunganId, deletedAt: null } } } : {}),
      ...(opts.periode ? { periodeAt: { gte: opts.periode.dari, lt: opts.periode.sampai } } : {}),
      ...(q ? { OR: [{ noSep: { contains: q } }, { koderNama: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: opts.limit,
    include: klaimInclude,
  });
}

/** Baris ramping klaim hidup dalam rentang periode — untuk ringkasan per bulan (C-A24). */
export function listRingkasPeriode(opts: { dari: Date; sampai: Date; limit: number }) {
  return db().klaim.findMany({
    where: { deletedAt: null, periodeAt: { gte: opts.dari, lt: opts.sampai } },
    take: opts.limit,
    select: { jenisRawat: true, tahap: true, statusBpjs: true, periodeAt: true },
  });
}

/** Kunjungan yang sudah jadi anggota klaim hidup (tidak boleh jadi kandidat lagi). */
export async function listKunjunganTerklaim(kunjunganIds: string[]): Promise<Set<string>> {
  if (kunjunganIds.length === 0) return new Set();
  const rows = await db().klaimKunjungan.findMany({
    where: { kunjunganId: { in: kunjunganIds }, deletedAt: null, klaim: { deletedAt: null } },
    select: { kunjunganId: true },
  });
  return new Set(rows.map((r) => r.kunjunganId));
}

/** Update header dengan penjaga versi. Kembalikan true bila berhasil (versi cocok). */
export async function updateGuarded(id: string, expectedVersion: number, data: UbahKlaim, tx?: Tx) {
  const res = await db(tx).klaim.updateMany({
    where: { id, version: expectedVersion, deletedAt: null },
    data: { ...keData(data), version: { increment: 1 } },
  });
  return res.count === 1;
}

/**
 * Update dengan menaikkan versi TANPA memeriksa versi lama — untuk sinkronisasi dari E-Klaim (tarik/
 * status) yang sumber kebenarannya E-Klaim, bukan isian pengguna.
 */
export function updateSinkron(id: string, data: UbahKlaim, tx?: Tx) {
  return db(tx).klaim.updateMany({ where: { id, deletedAt: null }, data: { ...keData(data), version: { increment: 1 } } });
}

/** Update tanpa menaikkan versi — catatan sistem (galat terakhir, penanda basi). */
export function updateSistem(id: string, data: UbahKlaim, tx?: Tx) {
  return db(tx).klaim.updateMany({ where: { id, deletedAt: null }, data: keData(data) });
}

/**
 * Klaim hidup (mode tersimpan ∈ `modes`) yang datanya sudah dikirim ke E-Klaim dan belum terkirim ke BPJS —
 * kelompok yang isiannya ikut berubah bila konfigurasi klaim (kode tarif) berganti.
 */
const whereDataTerkirim = (modes: readonly string[]): Prisma.KlaimWhereInput => ({
  deletedAt: null,
  mode: { in: [...modes] },
  dataHash: { not: null },
  tahap: { not: "Terkirim" },
});

export function hitungDataTerkirim(modes: readonly string[], tx?: Tx) {
  return db(tx).klaim.count({ where: whereDataTerkirim(modes) });
}

/**
 * Tandai basi (catatan sistem, versi tetap) — kirim/final tertahan sampai data dikirim ulang. `hanyaKunjungan` =
 * batasi ke klaim yang beranggotakan salah satu kunjungan itu.
 */
export async function tandaiBasiDataTerkirim(modes: readonly string[], alasan: string, tx?: Tx, hanyaKunjungan?: readonly string[]) {
  if (hanyaKunjungan && hanyaKunjungan.length === 0) return 0;
  const where: Prisma.KlaimWhereInput = hanyaKunjungan
    ? { AND: [whereDataTerkirim(modes), { kunjungan: { some: { kunjunganId: { in: [...hanyaKunjungan] }, deletedAt: null } } }] }
    : whereDataTerkirim(modes);
  const r = await db(tx).klaim.updateMany({ where, data: { basi: true, basiAlasan: alasan } });
  return r.count;
}

export async function softDelete(id: string, expectedVersion: number, alasan: string, oleh: string, tx?: Tx) {
  const now = new Date();
  const res = await db(tx).klaim.updateMany({
    where: { id, version: expectedVersion, deletedAt: null },
    data: { deletedAt: now, alasanHapus: alasan, dihapusOleh: oleh, version: { increment: 1 } },
  });
  if (res.count !== 1) return false;
  await db(tx).klaimKunjungan.updateMany({ where: { klaimId: id, deletedAt: null }, data: { deletedAt: now } });
  return true;
}

// ── Anak klaim ──────────────────────────────────────────────

export function listKoding(klaimId: string) {
  return db().koding.findMany({
    where: { klaimId, deletedAt: null },
    orderBy: [{ sistem: "asc" }, { jenis: "asc" }, { urutan: "asc" }],
  });
}

export interface BarisKodingBaru {
  urutan: number;
  kode: string;
  deskripsi: string;
  jumlah: number;
  grupSetting: number | null;
  sumberKlinis: string | null;
  imTidakBerlaku: boolean;
  authorNama: string | null;
  authorPegawaiId: string | null;
}

/**
 * Ganti SELURUH koding satu sistem × jenis (notasi E-Klaim selalu mengirim daftar utuh, C-T5): baris
 * hidup lama di-soft-delete (jejak), baris baru disisipkan berurutan. Panggil di dalam transaksi.
 */
export async function gantiKoding(klaimId: string, sistem: "idrg" | "inacbg", jenis: "dx" | "px", baris: BarisKodingBaru[], tx: Tx) {
  await db(tx).koding.updateMany({ where: { klaimId, sistem, jenis, deletedAt: null }, data: { deletedAt: new Date() } });
  if (baris.length === 0) return;
  await db(tx).koding.createMany({ data: baris.map((b) => ({ ...b, klaimId, sistem, jenis })) });
}

export function listGrouping(klaimIds: string[]) {
  if (klaimIds.length === 0) return Promise.resolve([]);
  return db().groupingRun.findMany({ where: { klaimId: { in: klaimIds } }, orderBy: { at: "asc" } });
}

export function listStatusRiwayat(klaimId: string) {
  return db().statusBpjsRiwayat.findMany({ where: { klaimId }, orderBy: { tanggal: "desc" } });
}

export function insertStatusRiwayat(
  data: { klaimId: string; status: string; keterangan: string | null; sumber: "ws" | "manual"; tanggal: Date; olehNama: string | null; olehUserId: string | null },
  tx?: Tx,
) {
  return db(tx).statusBpjsRiwayat.create({ data });
}

export function insertSnapshot(
  data: {
    klaimId: string;
    payload: object;
    tarifRs: object;
    invoiceRefs: object[];
    hash: string;
    dikirimAt: Date;
    olehNama: string | null;
    olehUserId: string | null;
  },
  tx?: Tx,
) {
  return db(tx).dataSnapshot.create({
    data: {
      ...data,
      payload: data.payload as Prisma.InputJsonValue,
      tarifRs: data.tarifRs as Prisma.InputJsonValue,
      invoiceRefs: data.invoiceRefs as Prisma.InputJsonValue,
    },
  });
}

export function insertGrouping(
  data: {
    klaimId: string;
    sistem: "idrg" | "inacbg";
    stage: 1 | 2;
    pilihan: string[];
    kodeHasil: string;
    deskripsi: string;
    mdc: string | null;
    costWeight: number | null;
    tarif: number;
    valid: boolean;
    opsi: object[];
    statusCd: string | null;
    respons: object | null;
    logicVersion: string | null;
    scriptVersion: string | null;
    olehNama: string | null;
    olehUserId: string | null;
  },
  tx?: Tx,
) {
  return db(tx).groupingRun.create({
    data: {
      ...data,
      opsi: data.opsi as Prisma.InputJsonValue,
      respons: data.respons === null ? Prisma.DbNull : (data.respons as Prisma.InputJsonValue),
    },
  });
}

/** Klaim hidup yang memuat kunjungan (anggota aktif) — pengaman reopen kunjungan (EG-25). */
export function listTerkaitKunjungan(kunjunganId: string, tx?: Tx) {
  return db(tx).klaim.findMany({
    where: { deletedAt: null, kunjungan: { some: { kunjunganId, deletedAt: null } } },
    select: {
      id: true,
      noSep: true,
      tahap: true,
      statusBpjs: true,
      finalAt: true,
      terkirimBpjsAt: true,
      terkirimKemkesAt: true,
    },
  });
}
