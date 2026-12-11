"use client";

// Primitif tampilan kecil landing Rawat Inap: bilah komposisi okupansi, chip kelas, dan grup
// tombol tersegmen (filter). Dipakai ringkasan, panel tempat tidur, peta bed, dan census.

import type { ReactNode } from "react";
import { cn } from "@/lib/ui/utils";
import type { RIKelas } from "@/lib/data";
import { BED_STATE_TONE, RI_KELAS_CFG, komposisi, type BedCounts } from "./riLandingShared";

/** Perluasan area sentuh tombol kecil (24 px) ke ±44 px di layar sentuh, tanpa mengubah tata letak. */
export const SENTUH = "relative pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2.5";

/** Bilah komposisi okupansi bertumpuk (terisi · dipesan · tersedia · nonaktif), celah 2 px antarsegmen. */
export function KomposisiBar({ counts, className, tebal = "h-2" }: { counts: BedCounts; className?: string; tebal?: string }) {
  const seg = komposisi(counts);
  const ringkas = seg.map((s) => `${BED_STATE_TONE[s.state].label} ${s.n}`).join(", ");
  return (
    <div
      role="img"
      aria-label={counts.total === 0 ? "Belum ada tempat tidur" : `Komposisi ${counts.total} tempat tidur: ${ringkas}`}
      className={cn("flex w-full gap-0.5 overflow-hidden rounded-full bg-slate-100", tebal, className)}
    >
      {seg.map((s) => (
        <span
          key={s.state}
          className={cn("h-full first:rounded-l-full last:rounded-r-full transition-[flex-grow] duration-500 motion-reduce:transition-none", BED_STATE_TONE[s.state].bar)}
          style={{ flexGrow: s.n, flexBasis: 0 }}
        />
      ))}
    </div>
  );
}

/** Chip kelas: titik identitas + label (atau ubin ikon bila `ikon`). */
export function KelasChip({ kelas, ikon = false, className }: { kelas: RIKelas; ikon?: boolean; className?: string }) {
  const cfg = RI_KELAS_CFG[kelas];
  const Icon = cfg.icon;
  if (ikon) {
    return (
      <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", cfg.tile, className)}>
        <Icon className="size-3.5" />
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700", className)}>
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", cfg.dot)} />
      {cfg.label}
    </span>
  );
}

export interface OpsiSegmen<T extends string> {
  value: T;
  label: ReactNode;
  /** Jumlah di samping label (opsional). */
  n?: number;
  /** Titik warna di depan label (opsional). */
  dot?: string;
}

/**
 * Grup tombol tersegmen (pilihan tunggal) — `role="group"` + `aria-pressed` per tombol, sehingga
 * pembaca layar mengumumkan keadaan terpilih. Lintasan slate-100, tombol aktif = permukaan putih.
 */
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
    <div role="group" aria-label={label} className={cn("inline-flex flex-wrap items-center gap-0.5 rounded-lg bg-slate-100 p-0.5", className)}>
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
              "inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors outline-none",
              "focus-visible:ring-2 focus-visible:ring-emerald-500/60",
              aktif ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900",
            )}
          >
            {o.dot && <span aria-hidden="true" className={cn("size-1.5 rounded-full", o.dot)} />}
            {o.label}
            {o.n !== undefined && (
              <span className={cn("tabular-nums text-[10px]", aktif ? "text-slate-500" : "text-slate-400")}>{o.n}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
