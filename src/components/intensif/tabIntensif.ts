import { ArrowRightFromLine, BadgeCheck, type LucideIcon } from "lucide-react";
import type { AcuanDraf } from "@/lib/draf/simpananDraf";
import { DRAF_KEPUTUSAN } from "./keluar/isianKeluar";
import { DRAF_PENILAIAN } from "./kriteria/isianPenilaian";

interface TabIntensif {
  id: string;
  label: string;
  icon: LucideIcon;
  draf: readonly AcuanDraf[];
}

export const TAB_INTENSIF: readonly TabIntensif[] = [
  { id: "kriteria-intensif", label: "Kriteria Intensif", icon: BadgeCheck, draf: [DRAF_PENILAIAN.Masuk, DRAF_PENILAIAN.Keluar] },
  { id: "keluar-intensif", label: "Keluar Intensif", icon: ArrowRightFromLine, draf: [DRAF_KEPUTUSAN, DRAF_PENILAIAN.Keluar] },
];
