// bedAllocationDal — akses Prisma MURNI domain encounter.BedAllocation. Tanpa aturan bisnis.
// Terima `tx?` (transaksi dimiliki Service). Status aktif = Reserved|Occupied (memakai bed).

import { db, type Tx } from "@/lib/db/prisma";
import { kelasRuangan } from "@/lib/ruangan/jenisRuangan";

type AllocStatus = "Reserved" | "Occupied" | "Released";
const ACTIVE: AllocStatus[] = ["Reserved", "Occupied"];

export interface CreateAllocationData {
  bedId: string;
  kunjunganId: string;
  status: AllocStatus; // Reserved (RI daftar) | Occupied (IGD terima)
  occupiedAt?: Date;
}

export type BedAllocationEntity = Awaited<ReturnType<typeof findActiveByKunjungan>>;
export type BedAllocationActiveRow = Awaited<ReturnType<typeof listActive>>[number];

// ── Create ───────────────────────────────────────────────────────────────────
export function create(data: CreateAllocationData, tx?: Tx) {
  return db(tx).bedAllocation.create({ data });
}

// ── Reads ──────────────────────────────────────────────────────────────────────
/**
 * Alokasi aktif (Reserved/Occupied) — semua, atau dibatasi ke set bed tertentu.
 * Sertakan ringkasan kunjungan+pasien (nama/no RM) untuk bed-map visual "siapa mengisi".
 */
export function listActive(bedIds?: string[], tx?: Tx) {
  return db(tx).bedAllocation.findMany({
    where: {
      status: { in: ACTIVE },
      ...(bedIds ? { bedId: { in: bedIds } } : {}),
    },
    orderBy: { reservedAt: "desc" },
    include: {
      kunjungan: { select: { noKunjungan: true, pasien: { select: { nama: true, noRm: true } } } },
    },
  });
}

export async function bedDipakai(bedIds: string[], tx?: Tx): Promise<string[]> {
  const alokasi = await db(tx).bedAllocation.findMany({
    where: { bedId: { in: bedIds }, status: { in: ACTIVE } },
    select: { bedId: true },
  });
  return alokasi.map((a) => a.bedId);
}

export async function ruanganDitempati(ruanganId: string, tx?: Tx): Promise<boolean> {
  const [dirawat, akanPindah, ditempati] = await Promise.all([
    db(tx).kunjungan.findFirst({
      where: { ruanganId, unit: { in: ["IGD", "RawatInap"] }, status: { in: ["Registered", "Queued", "InService"] }, deletedAt: null },
      select: { id: true },
    }),
    db(tx).mutasi.findFirst({ where: { keRuanganId: ruanganId, status: "Diajukan" }, select: { id: true } }),
    db(tx).bedAllocation.findFirst({
      where: { status: "Occupied", kunjungan: { ruanganId, unit: "IGD", status: "Completed", deletedAt: null } },
      select: { id: true },
    }),
  ]);
  return dirawat !== null || akanPindah !== null || ditempati !== null;
}

/** Alokasi aktif milik satu kunjungan (untuk flip Occupied / release). */
export function findActiveByKunjungan(kunjunganId: string, tx?: Tx) {
  return db(tx).bedAllocation.findFirst({
    where: { kunjunganId, status: { in: ACTIVE } },
  });
}

// ── Mutations ────────────────────────────────────────────────────────────────--
/** Lepas semua alokasi aktif kunjungan (batal/pulang/transfer). Mengembalikan count. */
export async function releaseByKunjungan(kunjunganId: string, when: Date, tx?: Tx): Promise<number> {
  const res = await db(tx).bedAllocation.updateMany({
    where: { kunjunganId, status: { in: ACTIVE } },
    data: { status: "Released", releasedAt: when, version: { increment: 1 } },
  });
  return res.count;
}

/** Lepas HANYA alokasi berstatus tertentu milik kunjungan (mutasi: bed asal / reservasi tujuan). */
export async function releaseByKunjunganStatus(
  kunjunganId: string,
  status: Exclude<AllocStatus, "Released">,
  when: Date,
  tx?: Tx,
): Promise<number> {
  const res = await db(tx).bedAllocation.updateMany({
    where: { kunjunganId, status },
    data: { status: "Released", releasedAt: when, version: { increment: 1 } },
  });
  return res.count;
}

/** Alokasi aktif berstatus tertentu milik kunjungan (Occupied = bed yang ditempati sekarang). */
export function findByKunjunganStatus(kunjunganId: string, status: Exclude<AllocStatus, "Released">, tx?: Tx) {
  return db(tx).bedAllocation.findFirst({ where: { kunjunganId, status } });
}

export async function listDitahanPasien(patientIds: readonly string[], tx?: Tx) {
  const alokasi = await db(tx).bedAllocation.findMany({
    where: { status: "Occupied", kunjungan: { patientId: { in: [...patientIds] }, unit: "IGD", status: "Completed", deletedAt: null } },
    select: { bedId: true, kunjunganId: true, kunjungan: { select: { patientId: true } } },
  });
  if (alokasi.length === 0) return [];
  const bed = await db(tx).bed.findMany({
    where: { id: { in: alokasi.map((a) => a.bedId) } },
    select: { id: true, kode: true, location: { select: { id: true, nama: true, locationType: true, kelas: true } } },
  });
  return bed.flatMap(({ id, kode, location }) => {
    const pemakai = alokasi.find((a) => a.bedId === id);
    const kelas = kelasRuangan(location);
    if (!pemakai || !kelas) return [];
    const { bedId, kunjunganId, kunjungan: { patientId } } = pemakai;
    return [{ bedId, kunjunganId, patientId, bedKode: kode, ruanganId: location.id, ruanganNama: location.nama, kelas }];
  });
}

export type BedDitahan = Awaited<ReturnType<typeof listDitahanPasien>>[number];

export async function listAkhirBedIgd(kunjunganIds: readonly string[], kini: Date, tx?: Tx): Promise<Map<string, Date>> {
  if (kunjunganIds.length === 0) return new Map();
  const alokasi = await db(tx).bedAllocation.findMany({
    where: {
      kunjunganId: { in: [...kunjunganIds] },
      occupiedAt: { not: null },
      kunjungan: { unit: "IGD", status: "Completed", disposisi: "Rawat_Inap", areaRawat: { in: ["RawatInap", "Intensif"] } },
    },
    orderBy: { occupiedAt: "asc" },
    select: { kunjunganId: true, releasedAt: true },
  });
  return new Map(alokasi.map(({ kunjunganId, releasedAt }) => [kunjunganId, releasedAt ?? kini]));
}

/** Reserved → Occupied (mis. admisi RI). Mengembalikan count (0 = tak ada reservasi aktif). */
export async function occupyByKunjungan(kunjunganId: string, when: Date, tx?: Tx): Promise<number> {
  const res = await db(tx).bedAllocation.updateMany({
    where: { kunjunganId, status: "Reserved" },
    data: { status: "Occupied", occupiedAt: when, version: { increment: 1 } },
  });
  return res.count;
}
