import type { TingkatNews2 } from "@/lib/vital/news2";
import type { Tingkat } from "@/lib/vital/peringatan";

export const NADA_SEL: Record<Tingkat, { kotak: string; nilai: string; ket: string }> = {
  normal: { kotak: "bg-slate-50", nilai: "text-slate-900", ket: "text-slate-600" },
  netral: { kotak: "bg-slate-50", nilai: "text-slate-900", ket: "text-slate-600" },
  waspada: { kotak: "bg-amber-50", nilai: "text-amber-950", ket: "text-amber-800" },
  kritis: { kotak: "bg-rose-50", nilai: "text-rose-900", ket: "text-rose-700" },
  kosong: { kotak: "bg-slate-50", nilai: "text-slate-600", ket: "text-slate-600" },
};

export const NADA_TEKS: Record<Tingkat, string> = {
  normal: "text-slate-900", netral: "text-slate-900", kosong: "text-slate-500", waspada: "font-semibold text-amber-800", kritis: "font-semibold text-rose-700",
};

export const NADA_NEWS2: Record<TingkatNews2, { lencana: string; label: string }> = {
  rendah: { lencana: "bg-emerald-50 text-emerald-900", label: "risiko rendah" },
  sedang: { lencana: "bg-amber-100 text-amber-950", label: "risiko sedang" },
  tinggi: { lencana: "bg-rose-100 text-rose-900", label: "risiko tinggi" },
};
