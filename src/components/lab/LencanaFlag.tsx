import { ArrowDown, ArrowUp, Siren } from "lucide-react";
import type { FlagHasil } from "@/lib/lab/aturanHasil";
import { cn } from "@/lib/ui/utils";

const FLAG: Record<FlagHasil, { label: string; warna: string; Ikon?: typeof ArrowUp }> = {
  N: { label: "Normal", warna: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  H: { label: "Tinggi", warna: "bg-amber-50 text-amber-900 ring-amber-200", Ikon: ArrowUp },
  L: { label: "Rendah", warna: "bg-sky-50 text-sky-800 ring-sky-200", Ikon: ArrowDown },
  C: { label: "Kritis", warna: "bg-rose-600 text-white ring-rose-600", Ikon: Siren },
};

export function LencanaFlag({ flag }: { flag: FlagHasil }) {
  const { label, warna, Ikon } = FLAG[flag];
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full px-1.5 text-[10px] font-semibold ring-1 ring-inset", warna)}>
      {Ikon && <Ikon aria-hidden="true" className="size-3" />}
      {label}
    </span>
  );
}
