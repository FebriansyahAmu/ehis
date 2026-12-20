"use client";

// Primitif tampilan kecil landing Rawat Jalan: grup tombol tersegmen, bilah komposisi status,
// dan chip poli. Fokus memakai token --ui-ring (data-accent="sky" di pembungkus halaman).

import type { ReactNode } from "react";
import type { RJPoli } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import type { RJOrderStatus } from "@/lib/rawat-jalan/rjQueueStore";
import { POLI_CFG } from "../rjShared";
import { RJ_STATUS } from "./rjLanding";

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

export interface SegmenKomposisi {
  status: RJOrderStatus;
  n: number;
}

/** Bilah komposisi bertumpuk per status, celah 2 px antarsegmen; nama aksesibel merangkum isinya. */
export function KomposisiStatus({ seg, className, tebal = "h-1.5" }: { seg: SegmenKomposisi[]; className?: string; tebal?: string }) {
  const isi = seg.filter((s) => s.n > 0);
  const total = isi.reduce((a, s) => a + s.n, 0);
  const ringkas = isi.map((s) => `${RJ_STATUS[s.status].label} ${s.n}`).join(", ");
  return (
    <div
      role="img"
      aria-label={total === 0 ? "Belum ada kunjungan" : `Komposisi ${total} kunjungan: ${ringkas}`}
      className={cn("flex w-full gap-0.5 overflow-hidden rounded-full bg-slate-100", tebal, className)}
    >
      {isi.map((s) => (
        <span
          key={s.status}
          className={cn("h-full first:rounded-l-full last:rounded-r-full transition-[flex-grow] duration-500 motion-reduce:transition-none", RJ_STATUS[s.status].bar)}
          style={{ flexGrow: s.n, flexBasis: 0 }}
        />
      ))}
    </div>
  );
}

/** Lencana status antrean: titik + label (bukan warna saja). */
export function StatusLencana({ status, className }: { status: RJOrderStatus; className?: string }) {
  const s = RJ_STATUS[status];
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center gap-1 rounded-md px-1.5 text-[10px] font-medium whitespace-nowrap", s.badge, className)}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", s.dot, status === "Dipanggil" && "animate-pulse motion-reduce:animate-none")} />
      {s.label}
    </span>
  );
}

/** Chip poli: titik identitas + label, permukaan netral. */
export function PoliChip({ poli, className }: { poli: RJPoli; className?: string }) {
  const c = POLI_CFG[poli];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700", className)}>
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", c.dot)} />
      {c.label}
    </span>
  );
}
