import type { Prisma } from "@/generated/prisma/client";
import { listAkhirBedIgd } from "@/lib/dal/bedAllocationDal";
import { db, type Tx } from "@/lib/db/prisma";
import { akhirRawat } from "@/lib/kunjungan/akhirRawat";

export const RIWAYAT_RAWAT = {
  id: true,
  dilayaniAt: true,
  waktuKunjungan: true,
  mutasi: { where: { status: "Selesai" }, select: { id: true, selesaiAt: true, dariKelas: true, keKelas: true, dariRuanganNama: true, keRuanganNama: true } },
} satisfies Prisma.KunjunganSelect;

export const VENTILASI_BERJALAN = {
  where: { selesaiAt: null, deletedAt: null },
  select: { jenis: true, mulaiAt: true },
  orderBy: { mulaiAt: "desc" },
} satisfies Prisma.Kunjungan$ventilasiArgs;

export async function listPindah(kunjunganId: string, tx?: Tx) {
  return db(tx).mutasi.findMany({ where: { ...RIWAYAT_RAWAT.mutasi.where, kunjunganId }, select: RIWAYAT_RAWAT.mutasi.select });
}

export async function listAsalIgd(ranapIds: readonly string[], tx?: Tx) {
  if (ranapIds.length === 0) return [];
  const spri = await db(tx).spri.findMany({
    where: { riKunjunganId: { in: [...ranapIds] }, status: "Dikonsumsi", deletedAt: null, kunjungan: { unit: "IGD", deletedAt: null } },
    select: { riKunjunganId: true, kunjungan: { select: { ...RIWAYAT_RAWAT, selesaiAt: true, ventilasi: VENTILASI_BERJALAN } } },
  });
  const akhirBed = await listAkhirBedIgd(spri.map((s) => s.kunjungan.id), new Date(), tx);
  return spri.map(({ riKunjunganId, kunjungan: { selesaiAt, ...igd } }) => ({
    ranapId: riKunjunganId,
    igd: { ...igd, akhirRawat: akhirRawat(selesaiAt, akhirBed.get(igd.id)) },
  }));
}
