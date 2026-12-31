import * as resepDal from "@/lib/dal/resep/resepDal";
import type { Tx } from "@/lib/db/prisma";
import { resepBerlaku } from "@/lib/resep/henti";
import { penilaiBatas, type BatasObat, type PenilaiBatas } from "@/lib/services/obat/batasObatService";

export type MasihDipakai = (batas: BatasObat | null) => boolean;

export const belumLewat = (kini: Date): MasihDipakai => (batas) => batas === null || batas.sampai > kini;

export const belumBerhentiOtomatis = (kini: Date): MasihDipakai => (batas) => belumLewat(kini)(batas) || !batas?.otomatis;

export interface ResepBerjalan {
  resep: resepDal.ResepOrderEntity[];
  batas: PenilaiBatas;
}

export async function resepBerjalan(kunjunganId: string, masihDipakai: MasihDipakai, tx?: Tx): Promise<ResepBerjalan> {
  const berlaku = (await resepDal.listByKunjungan(kunjunganId, tx)).filter((r) => !r.isObatPulang && resepBerlaku(r.status));
  const batas = await penilaiBatas([...new Set(berlaku.flatMap((r) => r.items.map((i) => i.kodeObat)))], tx);
  const resep = berlaku.map((r) => ({ ...r, items: r.items.filter((i) => i.dihentikanAt === null && masihDipakai(batas(i, r.createdAt))) }));
  return { resep: resep.filter((r) => r.items.length > 0), batas };
}
