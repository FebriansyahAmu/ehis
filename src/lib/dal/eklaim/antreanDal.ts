// antreanDal — tabel `eklaim.kirim_antrean` (EG-33). Tanpa aturan bisnis. Pengambilan entri oleh worker
// atomik lewat updateMany WHERE status = 'menunggu' (count 0 = sudah diambil proses lain).

import { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";

const AKTIF = ["menunggu", "diproses"];

export const antreanSelect = {
  id: true,
  klaimId: true,
  asal: true,
  status: true,
  percobaan: true,
  perluCek: true,
  jadwalAt: true,
  mulaiAt: true,
  selesaiAt: true,
  galat: true,
  keterangan: true,
  dimintaOleh: true,
  dimintaOlehUserId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.KirimAntreanSelect;

export type AntreanRow = Prisma.KirimAntreanGetPayload<{ select: typeof antreanSelect }>;

export interface BuatEntri {
  klaimId: string;
  asal: "individual" | "kolektif";
  dimintaOleh: string;
  dimintaOlehUserId: string | null;
}

/** Buat entri menunggu. Kembalikan null bila klaim sudah punya entri aktif (indeks unik parsial). */
export async function create(d: BuatEntri, tx?: Tx): Promise<AntreanRow | null> {
  try {
    return await db(tx).kirimAntrean.create({ data: { ...d, status: "menunggu" }, select: antreanSelect });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return null;
    throw e;
  }
}

export function findById(id: string) {
  return db().kirimAntrean.findUnique({ where: { id }, select: antreanSelect });
}

export function findAktifByKlaim(klaimId: string, tx?: Tx) {
  return db(tx).kirimAntrean.findFirst({ where: { klaimId, status: { in: AKTIF } }, select: antreanSelect });
}

/** klaimId → entri aktif (untuk kirim kolektif: lewati yang sudah antre). */
export async function klaimBerantrean(klaimIds: string[]): Promise<Set<string>> {
  if (klaimIds.length === 0) return new Set();
  const rows = await db().kirimAntrean.findMany({
    where: { klaimId: { in: klaimIds }, status: { in: AKTIF } },
    select: { klaimId: true },
  });
  return new Set(rows.map((r) => r.klaimId));
}

/** Entri menunggu yang jatuh tempo, terlama dulu. */
export function listJatuhTempo(limit: number, kini = new Date()) {
  return db().kirimAntrean.findMany({
    where: { status: "menunggu", jadwalAt: { lte: kini } },
    orderBy: [{ jadwalAt: "asc" }, { createdAt: "asc" }],
    take: limit,
    select: { id: true },
  });
}

/** Ambil entri menunggu → diproses. Kembalikan baris sesudah diambil, atau null bila didahului proses lain. */
export async function ambil(id: string, opts: { abaikanJadwal?: boolean } = {}): Promise<AntreanRow | null> {
  const kini = new Date();
  const res = await db().kirimAntrean.updateMany({
    where: { id, status: "menunggu", ...(opts.abaikanJadwal ? {} : { jadwalAt: { lte: kini } }) },
    data: { status: "diproses", mulaiAt: kini },
  });
  if (res.count !== 1) return null;
  return db().kirimAntrean.findUnique({ where: { id }, select: antreanSelect });
}

/** Entri diproses yang macet (proses mati di tengah jalan) → menunggu, dicek dulu ke E-Klaim. */
export async function pulihkanMacet(sebelum: Date): Promise<number> {
  const res = await db().kirimAntrean.updateMany({
    where: { status: "diproses", mulaiAt: { lt: sebelum } },
    data: { status: "menunggu", perluCek: true, jadwalAt: new Date(), keterangan: "Proses kirim terhenti di tengah jalan — status dicek ulang ke E-Klaim" },
  });
  return res.count;
}

export interface UbahEntri {
  status: string;
  percobaan?: number;
  perluCek?: boolean;
  jadwalAt?: Date;
  selesaiAt?: Date | null;
  galat?: object | null;
  keterangan?: string | null;
  dibatalkanOleh?: string | null;
}

function keData(d: UbahEntri): Prisma.KirimAntreanUpdateManyMutationInput {
  const { galat, ...rest } = d;
  if (galat === undefined) return rest;
  return { ...rest, galat: galat === null ? Prisma.DbNull : (galat as Prisma.InputJsonValue) };
}

/** Ubah entri dengan penjaga status asal. Kembalikan true bila berubah. */
export async function ubah(id: string, dariStatus: readonly string[], d: UbahEntri, tx?: Tx): Promise<boolean> {
  const res = await db(tx).kirimAntrean.updateMany({ where: { id, status: { in: [...dariStatus] } }, data: keData(d) });
  return res.count === 1;
}

export interface SaringAntrean {
  status?: readonly string[];
  /** Entri selesai (berhasil/gagal/dibatalkan) hanya sejak waktu ini. */
  selesaiSejak: Date;
  limit: number;
}

const klaimRingkas = {
  select: { id: true, noSep: true, jenisRawat: true, tahap: true, periodeAt: true, patientId: true, version: true, deletedAt: true },
} as const;

/** Daftar konsol: semua entri aktif & ditahan + entri selesai yang baru. Terbaru dulu. */
export function list(s: SaringAntrean) {
  return db().kirimAntrean.findMany({
    where: {
      ...(s.status ? { status: { in: [...s.status] } } : {}),
      OR: [{ status: { in: ["menunggu", "diproses", "ditahan"] } }, { updatedAt: { gte: s.selesaiSejak } }],
    },
    orderBy: [{ updatedAt: "desc" }],
    take: s.limit,
    select: { ...antreanSelect, klaim: klaimRingkas },
  });
}

export type AntreanDenganKlaim = Awaited<ReturnType<typeof list>>[number];

/** Jumlah per status: aktif & ditahan seluruhnya, selesai sejak `selesaiSejak`. */
export async function hitung(selesaiSejak: Date): Promise<Record<string, number>> {
  const rows = await db().kirimAntrean.groupBy({
    by: ["status"],
    where: { OR: [{ status: { in: ["menunggu", "diproses", "ditahan"] } }, { updatedAt: { gte: selesaiSejak } }] },
    _count: { _all: true },
  });
  return Object.fromEntries(rows.map((r) => [r.status, r._count._all]));
}

/** Pasien (nama + No. RM) untuk daftar konsol — tanpa NIK. */
export function listPasien(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([]);
  return db().pasien.findMany({ where: { id: { in: ids } }, select: { id: true, nama: true, noRm: true } });
}

/** Klaim hidup + versi untuk kirim kolektif. */
export function listKlaimByIds(ids: string[]) {
  return db().klaim.findMany({
    where: { id: { in: ids }, deletedAt: null },
    select: { id: true, noSep: true, tahap: true, basi: true, dataHash: true, mode: true, kirimStatus: true },
  });
}
