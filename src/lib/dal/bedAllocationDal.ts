// bedAllocationDal — akses Prisma MURNI domain encounter.BedAllocation. Tanpa aturan bisnis.
// Terima `tx?` (transaksi dimiliki Service). Status aktif = Reserved|Occupied (memakai bed).

import { db, type Tx } from "@/lib/db/prisma";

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
  const [dirawat, akanPindah] = await Promise.all([
    db(tx).kunjungan.findFirst({
      where: { ruanganId, unit: { in: ["IGD", "RawatInap"] }, status: { in: ["Registered", "Queued", "InService"] }, deletedAt: null },
      select: { id: true },
    }),
    db(tx).mutasi.findFirst({ where: { keRuanganId: ruanganId, status: "Diajukan" }, select: { id: true } }),
  ]);
  return dirawat !== null || akanPindah !== null;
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

/** Reserved → Occupied (mis. admisi RI). Mengembalikan count (0 = tak ada reservasi aktif). */
export async function occupyByKunjungan(kunjunganId: string, when: Date, tx?: Tx): Promise<number> {
  const res = await db(tx).bedAllocation.updateMany({
    where: { kunjunganId, status: "Reserved" },
    data: { status: "Occupied", occupiedAt: when, version: { increment: 1 } },
  });
  return res.count;
}
