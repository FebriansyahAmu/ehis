import * as bedAllocationDal from "@/lib/dal/bedAllocationDal";
import type { Tx } from "@/lib/db/prisma";
import { akhirRawat } from "@/lib/kunjungan/akhirRawat";
import { belumDiadmisi, type AreaRawat } from "@/lib/kunjungan/areaRawat";
import { menungguRanap } from "@/lib/kunjungan/menungguRanap";

interface Kunjungan {
  id: string;
  unit: string;
  areaRawat: AreaRawat;
  status: string;
  disposisi: string | null;
}

export const menungguAdmisi = async (
  kunjungan: Kunjungan, tx?: Tx, dal: Pick<typeof bedAllocationDal, "findByKunjunganStatus"> = bedAllocationDal,
): Promise<boolean> =>
  menungguRanap(kunjungan) && belumDiadmisi(kunjungan) && (await dal.findByKunjunganStatus(kunjungan.id, "Occupied", tx)) !== null;

export const sedangDirawat = async (kunjungan: Kunjungan): Promise<boolean> =>
  kunjungan.status === "InService" || menungguAdmisi(kunjungan);

export async function akhirRawatKunjungan(
  kunjungan: Pick<Kunjungan, "id" | "unit" | "areaRawat"> & { selesaiAt: Date | null }, kini: Date,
  dal: Pick<typeof bedAllocationDal, "listAkhirBedIgd"> = bedAllocationDal,
): Promise<Date | null> {
  const { id, selesaiAt } = kunjungan;
  if (!selesaiAt || !belumDiadmisi(kunjungan)) return selesaiAt;
  return akhirRawat(selesaiAt, (await dal.listAkhirBedIgd([id], kini)).get(id));
}
