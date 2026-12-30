import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/ui/utils";

export interface IsiUbin {
  label: string;
  ikon: LucideIcon;
  nilai: ReactNode;
  ket: string;
  perhatian?: boolean;
  dipilih?: boolean;
  onPilih: () => void;
}

export function UbinRingkasan({ label, ikon: Ikon, nilai, ket, perhatian = false, dipilih, onPilih }: IsiUbin) {
  return (
    <button
      type="button"
      aria-pressed={dipilih}
      onClick={onPilih}
      className={cn(
        "flex h-full w-full flex-col rounded-xl p-3 text-left shadow-xs ring-1 transition-colors outline-none ring-inset",
        "focus-visible:ring-2 focus-visible:ring-ring",
        perhatian ? "bg-amber-50 ring-amber-300/80 hover:bg-amber-100/60" : "bg-white ring-transparent hover:bg-slate-50",
        dipilih && "ring-2 ring-primary",
      )}
    >
      <span className={cn("flex items-center gap-1.5 text-xs", perhatian ? "text-amber-900" : "text-slate-600")}>
        <Ikon aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="min-w-0 truncate">{label}</span>
      </span>
      <span className={cn("mt-1.5 text-2xl leading-none font-semibold tabular-nums", perhatian ? "text-amber-950" : "text-slate-900")}>{nilai}</span>
      <span className={cn("mt-1.5 text-[11px] tabular-nums", perhatian ? "text-amber-900" : "text-slate-500")}>{ket}</span>
    </button>
  );
}
