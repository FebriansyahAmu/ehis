import { pesanGalat } from "@/components/shared/GalatMuat";
import { listFarmasiBmhp, type BmhpOrderFarmasiDTO } from "@/lib/api/bmhpOrder/bmhpOrder";
import { listFarmasiResep } from "@/lib/api/resep/resep";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { toResepItem, type ResepItem } from "./farmasiLanding";

export interface DataFarmasi {
  resep: ResepItem[];
  bmhp: BmhpOrderFarmasiDTO[];
  galatBmhp: string | null;
  pada: number;
}

export const INGATAN_FARMASI = makeIngatan<DataFarmasi>({ maks: 1 });

export async function muatFarmasi(signal: AbortSignal, lama: DataFarmasi | null): Promise<DataFarmasi> {
  const [resep, bmhp] = await Promise.allSettled([
    listFarmasiResep({ aktif: "1" }, signal),
    listFarmasiBmhp({ aktif: "1" }, signal),
  ]);
  if (resep.status === "rejected") throw resep.reason;
  return {
    resep: resep.value.map(toResepItem),
    bmhp: bmhp.status === "fulfilled" ? bmhp.value : lama?.bmhp ?? [],
    galatBmhp: bmhp.status === "rejected" ? pesanGalat(bmhp.reason) : null,
    pada: Date.now(),
  };
}

export function resepBaru(lama: readonly ResepItem[], kini: readonly ResepItem[]): ResepItem[] {
  const dikenal = new Set(lama.map((it) => it.id));
  return kini.filter((it) => it.tahap === "belum" && !dikenal.has(it.id));
}
