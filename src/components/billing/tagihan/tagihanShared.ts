import { Activity, BedDouble, Stethoscope, type LucideIcon } from "lucide-react";
import { labelKelas, type KelasKhusus } from "@/lib/ruangan/jenisRuangan";

export type UnitFilter = "IGD" | "RJ" | "RI";
export type KelasFilter = "VIP" | "K1" | "K2" | "K3" | "RJ" | KelasKhusus;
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

const LABEL_BANGSAL: Partial<Record<KelasFilter, string>> = {
  VIP: "VIP", K1: "Kelas 1", K2: "Kelas 2", K3: "Kelas 3", RJ: "Rawat Jalan",
};

export const labelKelasTagihan = (kelas: KelasFilter): string => LABEL_BANGSAL[kelas] ?? labelKelas(kelas);
