import { MonitorPlay, MonitorSmartphone, type LucideIcon } from "lucide-react";

interface LayarAntrean {
  izin: string;
  href: string;
  ikon: LucideIcon;
  label: string;
}

export const LAYAR_ANTREAN: readonly LayarAntrean[] = [
  { izin: "antrean.display", href: "/ehis-antrian/display", ikon: MonitorPlay, label: "Layar display" },
  { izin: "antrean.displaypoli", href: "/ehis-antrian/display/poli", ikon: MonitorPlay, label: "Layar poliklinik" },
  { izin: "antrean.displayfarmasi", href: "/ehis-antrian/display/farmasi", ikon: MonitorPlay, label: "Layar farmasi" },
  { izin: "antrean.anjunganfarmasi", href: "/ehis-antrian/apm/farmasi", ikon: MonitorSmartphone, label: "Anjungan farmasi" },
  { izin: "antrean.anjungan", href: "/ehis-antrian/apm", ikon: MonitorSmartphone, label: "Anjungan" },
];
