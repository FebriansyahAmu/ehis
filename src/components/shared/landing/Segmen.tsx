"use client";

// Primitif landing bersama (Rawat Jalan · IGD): grup tombol tersegmen pilihan tunggal + perluasan
// area sentuh tombol kecil. Fokus memakai token --ui-ring (pasang data-accent di pembungkus halaman).

import type { ReactNode } from "react";
import { cn } from "@/lib/ui/utils";

/** Perluasan area sentuh tombol kecil (24 px) ke ±44 px di layar sentuh, tanpa mengubah tata letak. */
export const SENTUH = "relative pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2.5";

export interface OpsiSegmen<T extends string> {
  value: T;
  label: ReactNode;
  n?: number;
  dot?: string;
}

/** Pilihan tunggal — `role="group"` + `aria-pressed` per tombol. */
export function Segmen<T extends string>({
  label, value, onChange, opsi, className,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  opsi: OpsiSegmen<T>[];
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-slate-100 p-0.5", className)}>
      {opsi.map((o) => {
        const aktif = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={aktif}
            onClick={() => onChange(o.value)}
            className={cn(
              SENTUH,
              "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors outline-none",
              "focus-visible:ring-2 focus-visible:ring-ring",
              aktif ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900",
            )}
          >
            {o.dot && <span aria-hidden="true" className={cn("size-1.5 rounded-full", o.dot)} />}
            {o.label}
            {o.n !== undefined && (
              <span className={cn("text-[10px] tabular-nums", aktif ? "text-slate-500" : "text-slate-400")}>{o.n}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
