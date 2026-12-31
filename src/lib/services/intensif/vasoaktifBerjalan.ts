import * as papanDal from "@/lib/dal/intensif/papanDal";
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
  return obat.order.kunjungan.unit === "RawatInap" && !batas.otomatis;
}

export async function vasoaktifBerjalan(
  kunjunganIds: string[], kini: Date, { listObat = papanDal.listObat, muatBatas = penilaiBatas }: SumberVasoaktif = {},
): Promise<Map<string, ObatDiresepkan[]>> {
  const obat = (await listObat(kunjunganIds)).filter((o) => resepBerlaku(o.order.status) && termasukVasoaktif(o));
  if (obat.length === 0) return new Map();
  const nilaiBatas = await muatBatas(obat.map(({ kodeObat }) => kodeObat));
  return Map.groupBy(obat.filter((o) => masihBerjalan(o, nilaiBatas, kini)), ({ order }) => order.kunjunganId);
}
