import { ArrowRightFromLine, BadgeCheck, MonitorDot, type LucideIcon } from "lucide-react";
import { DRAF_CAIRAN } from "@/components/shared/medical-records/cairan/isianCairan";
import { DRAF_PANTAU } from "@/components/shared/medical-records/pantau/isianPantau";
import { DRAF_PERKEMBANGAN } from "@/components/shared/medical-records/pantau/perkembangan/isianPerkembangan";
import { DRAF_RENCANA } from "@/components/shared/medical-records/pantau/rencana/isianRencana";
import { DRAF_VITAL } from "@/components/shared/medical-records/ttv/isianVital";
import { useAdaDraf, type AcuanDraf } from "@/lib/draf/simpananDraf";
import { DRAF_KEPUTUSAN } from "./keluar/isianKeluar";
import { DRAF_PENILAIAN } from "./kriteria/isianPenilaian";

interface TabIntensif {
  id: string;
  label: string;
  icon: LucideIcon;
  draf: readonly AcuanDraf[];
}

export const TAB_UTAMA_INTENSIF = "lembar-pantau";
export const DIGANTI_LEMBAR_PANTAU = "ttv";

export const TAB_INTENSIF: readonly TabIntensif[] = [
  { id: TAB_UTAMA_INTENSIF, label: "Lembar Pantau", icon: MonitorDot, draf: [DRAF_PANTAU, DRAF_RENCANA, DRAF_PERKEMBANGAN, DRAF_VITAL, DRAF_CAIRAN] },
  { id: "kriteria-intensif", label: "Kriteria Intensif", icon: BadgeCheck, draf: [DRAF_PENILAIAN.Masuk, DRAF_PENILAIAN.Keluar] },
  { id: "keluar-intensif", label: "Keluar Intensif", icon: ArrowRightFromLine, draf: [DRAF_KEPUTUSAN, DRAF_PENILAIAN.Keluar] },
];

const HANYA_LEMBAR = TAB_INTENSIF.filter(({ id }) => id === TAB_UTAMA_INTENSIF);

export function useTabIntensif(intensif: boolean, kunjunganId: string, pernahIntensif: boolean): readonly TabIntensif[] {
  const adaPantau = useAdaDraf(DRAF_PANTAU, kunjunganId);
  const adaRencana = useAdaDraf(DRAF_RENCANA, kunjunganId);
  const adaPerkembangan = useAdaDraf(DRAF_PERKEMBANGAN, kunjunganId);
  if (intensif) return TAB_INTENSIF;
  return pernahIntensif || adaPantau || adaRencana || adaPerkembangan ? HANYA_LEMBAR : [];
}
