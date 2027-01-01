import { ArrowDown, ArrowUp, Check } from "lucide-react";
import { artiBalans, type NadaBalans } from "@/lib/cairan/balans";
import { cn } from "@/lib/ui/utils";

const IKON: Record<NadaBalans, IconComponent> = { seimbang: Check, lebih: ArrowUp, kurang: ArrowDown };
const WARNA: Record<NadaBalans, string> = {
  seimbang: "bg-emerald-50 text-emerald-800",
  lebih: "bg-amber-50 text-amber-900",
  kurang: "bg-sky-50 text-sky-900",
};

export function TandaBalans({ selisih }: { selisih: number }) {
  const { label, nada, berat } = artiBalans(selisih);
  const Ikon = IKON[nada];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", berat ? "bg-rose-50 text-rose-800" : WARNA[nada])}>
      <Ikon aria-hidden="true" className="size-3" />
      {label}
    </span>
  );
}
