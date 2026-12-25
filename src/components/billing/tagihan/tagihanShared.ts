import { Activity, BedDouble, Stethoscope, type LucideIcon } from "lucide-react";

export type UnitFilter = "IGD" | "RJ" | "RI";
export type KelasFilter = "VIP" | "K1" | "K2" | "K3" | "ICU" | "HCU" | "RJ";
export type PenjaminTipe = "umum" | "bpjs" | "asuransi" | "jamkesda";

interface ChipCfg {
  label: string;
  icon: LucideIcon;
  bg: string;
  text: string;
  ring: string;
  dot: string;
}

export const UNIT_CFG: Record<UnitFilter, ChipCfg> = {
  IGD: { label: "IGD", icon: Activity, bg: "bg-rose-50", text: "text-rose-700", ring: "ring-rose-300", dot: "bg-rose-500" },
  RJ: { label: "Rawat Jalan", icon: Stethoscope, bg: "bg-sky-50", text: "text-sky-700", ring: "ring-sky-300", dot: "bg-sky-500" },
  RI: { label: "Rawat Inap", icon: BedDouble, bg: "bg-teal-50", text: "text-teal-700", ring: "ring-teal-300", dot: "bg-teal-500" },
};

export const KELAS_CFG: Record<KelasFilter, { label: string; short: string }> = {
  VIP: { label: "VIP", short: "VIP" },
  K1: { label: "Kelas 1", short: "K1" },
  K2: { label: "Kelas 2", short: "K2" },
  K3: { label: "Kelas 3", short: "K3" },
  ICU: { label: "ICU", short: "ICU" },
  HCU: { label: "HCU", short: "HCU" },
  RJ: { label: "Rawat Jalan", short: "RJ" },
};
