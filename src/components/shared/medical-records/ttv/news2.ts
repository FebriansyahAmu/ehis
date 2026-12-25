import type { IGDVitalSigns, StatusKesadaran } from "@/lib/data";

export type NEWS2Level = "low" | "medium" | "high";

export function calcNEWS2(vs: IGDVitalSigns, kes: StatusKesadaran): { score: number; level: NEWS2Level } {
  let score = 0;
  let redFlag = false;
  const add = (pts: number) => { score += pts; if (pts === 3) redFlag = true; };

  add(vs.respirasi <= 8 ? 3 : vs.respirasi <= 11 ? 1 : vs.respirasi <= 20 ? 0 : vs.respirasi <= 24 ? 2 : 3);
  add(vs.spo2     <= 91 ? 3 : vs.spo2     <= 93 ? 2 : vs.spo2     <= 95 ? 1 : 0);
  add(vs.tdSistolik <= 90 ? 3 : vs.tdSistolik <= 100 ? 2 : vs.tdSistolik <= 110 ? 1 : vs.tdSistolik <= 219 ? 0 : 3);
  add(vs.nadi <= 40 ? 3 : vs.nadi <= 50 ? 1 : vs.nadi <= 90 ? 0 : vs.nadi <= 110 ? 1 : vs.nadi <= 130 ? 2 : 3);
  add(vs.suhu <= 35.0 ? 3 : vs.suhu <= 36.0 ? 1 : vs.suhu <= 38.0 ? 0 : vs.suhu <= 39.0 ? 1 : 2);
  add(kes === "Compos_Mentis" ? 0 : 3);

  const level: NEWS2Level = score >= 7 ? "high" : (score >= 5 || redFlag) ? "medium" : "low";
  return { score, level };
}

export const NEWS2_META: Record<NEWS2Level, { badge: string; dot: string; label: string }> = {
  low:    { badge: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200", dot: "bg-emerald-400",               label: "Rendah"   },
  medium: { badge: "bg-amber-50  text-amber-800  ring-1 ring-amber-300",    dot: "bg-amber-400",                 label: "Sedang"   },
  high:   { badge: "bg-rose-50   text-rose-800   ring-1 ring-rose-300",     dot: "bg-rose-500 animate-pulse",    label: "Kritis"   },
};
