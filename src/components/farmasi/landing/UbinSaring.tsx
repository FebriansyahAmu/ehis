"use client";

// Ubin ringkasan yang sekaligus saringan (Register N/P · PIO). `aria-pressed` = saringan aktif (cincin
// emerald, bukan warna saja). Sorotan amber/rose hanya bila butuh perhatian agar tetap bermakna.

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/ui/utils";

const SOROT = {
  amber: "bg-amber-50 ring-amber-300/80 hover:bg-amber-100/60",
  rose: "bg-rose-50 ring-rose-300/80 hover:bg-rose-100/60",
} as const;

export function UbinSaring({
  ikon: Ikon, nada, label, nilai, ket, sorot, aktif, onClick,
}: {
  ikon: LucideIcon;
  /** Kelas warna kotak ikon, mis. "bg-sky-100 text-sky-700". */
  nada: string;
  label: string;
  nilai: ReactNode;
  ket: ReactNode;
  sorot?: keyof typeof SOROT;
  aktif: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={aktif}
        onClick={onClick}
        className={cn(
          "block h-full w-full rounded-xl p-3 text-left shadow-xs ring-1 ring-inset transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
          sorot ? SOROT[sorot] : "bg-white ring-transparent hover:bg-slate-50",
          aktif && "ring-2 ring-emerald-500/70",
        )}
      >
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", nada)}>
            <Ikon className="size-3.5" />
          </span>
          <span className="truncate text-[11px] font-medium text-muted-foreground">{label}</span>
        </span>
        <span className="mt-2 block text-xl leading-tight font-semibold tracking-tight text-slate-900 tabular-nums">{nilai}</span>
        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground tabular-nums">{ket}</span>
      </button>
    </li>
  );
}
