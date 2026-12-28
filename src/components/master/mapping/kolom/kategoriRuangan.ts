import { tempatStok } from "@/lib/ruangan/tempatObat";

export const UNIT_CATEGORY_ORDER = ["Klinis", "Poli", "Penunjang", "Farmasi"] as const;

export type UnitCategory = (typeof UNIT_CATEGORY_ORDER)[number];

export const UNIT_CATEGORY_CFG: Record<UnitCategory, { label: string; bg: string; text: string; dot: string }> = {
  Klinis: { label: "Klinis", bg: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-500" },
  Poli: { label: "Poli", bg: "bg-sky-50", text: "text-sky-700", dot: "bg-sky-500" },
  Penunjang: { label: "Penunjang", bg: "bg-amber-50", text: "text-amber-800", dot: "bg-amber-500" },
  Farmasi: { label: "Farmasi", bg: "bg-teal-50", text: "text-teal-800", dot: "bg-teal-500" },
};

const PENUNJANG: readonly string[] = ["Penunjang", "Laboratorium", "Radiologi"];

export function unitCategory(tipeRuangan: string): UnitCategory {
  if (tipeRuangan === "Rawat_Jalan") return "Poli";
  if (PENUNJANG.includes(tipeRuangan)) return "Penunjang";
  return tempatStok(tipeRuangan) ? "Farmasi" : "Klinis";
}
