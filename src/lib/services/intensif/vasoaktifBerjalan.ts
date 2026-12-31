import * as papanDal from "@/lib/dal/intensif/papanDal";
import { dirawatInap } from "@/lib/kunjungan/areaRawat";
import { termasukVasoaktif, type ObatDiresepkan } from "@/lib/intensif/vasoaktif";
import { resepBerlaku } from "@/lib/resep/henti";
import { penilaiBatas, type PenilaiBatas } from "@/lib/services/obat/batasObatService";

type BarisObat = Awaited<ReturnType<typeof papanDal.listObat>>[number];

export interface SumberVasoaktif {
  listObat?: typeof papanDal.listObat;
  muatBatas?: (kodeObat: readonly string[]) => Promise<PenilaiBatas>;
}

function masihBerjalan(obat: BarisObat, nilaiBatas: PenilaiBatas, kini: Date): boolean {
  const batas = nilaiBatas(obat, obat.order.createdAt);
  if (batas === null || batas.sampai > kini) return true;
  const { kunjungan } = obat.order;
  return kunjungan.status === "InService" && dirawatInap(kunjungan) && !batas.otomatis;
}

export async function vasoaktifBerjalan(
  rangkaian: readonly (readonly string[])[], kini: Date, { listObat = papanDal.listObat, muatBatas = penilaiBatas }: SumberVasoaktif = {},
): Promise<Map<string, ObatDiresepkan[]>> {
  const perKunjungan = Map.groupBy((await listObat(rangkaian.flat())).filter((o) => resepBerlaku(o.order.status)), ({ order }) => order.kunjunganId);
  const diresepkan = rangkaian.map((terbaruDulu) => {
    const sumber = terbaruDulu.find((id) => perKunjungan.has(id));
    return { id: terbaruDulu[0], obat: (perKunjungan.get(sumber ?? "") ?? []).filter((o) => o.dihentikanAt === null && termasukVasoaktif(o)) };
  }).filter(({ obat }) => obat.length > 0);
  if (diresepkan.length === 0) return new Map();
  const nilaiBatas = await muatBatas(diresepkan.flatMap(({ obat }) => obat.map(({ kodeObat }) => kodeObat)));
  return new Map(diresepkan.map(({ id, obat }) => [id, obat.filter((o) => masihBerjalan(o, nilaiBatas, kini))]));
}
