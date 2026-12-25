import { TrendingDown, TrendingUp } from "lucide-react";
import type { Delta } from "@/lib/lab/deltaCheck";
import type { TitikTrenDTO } from "@/lib/schemas/lab/trenLab";
import { cn } from "@/lib/ui/utils";

const FLAG = {
  N: { label: "Normal", titik: "bg-emerald-600", teks: "text-emerald-800" },
  H: { label: "Tinggi", titik: "bg-amber-600", teks: "text-amber-900" },
  L: { label: "Rendah", titik: "bg-sky-700", teks: "text-sky-800" },
  C: { label: "Kritis", titik: "bg-rose-600", teks: "text-rose-700" },
};

export const tampilFlag = (flag: TitikTrenDTO["flag"]) =>
  flag ? FLAG[flag] : { label: "—", titik: "bg-slate-500", teks: "text-slate-900" };

const TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" });

export const fmtTanggal = (iso: string) => TANGGAL.format(new Date(iso));

export function LencanaDelta({ delta }: { delta: Delta }) {
  const Ikon = delta.naik ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-1.5 text-[11px] font-medium tabular-nums",
        delta.terpicu ? "bg-amber-100 text-amber-900" : "text-slate-600",
      )}
    >
      <Ikon aria-hidden className="size-3" />
      {delta.naik ? "+" : "−"}{delta.selisih.toLocaleString("id-ID")}
      {delta.terpicu && <span>perlu dicek</span>}
    </span>
  );
}
