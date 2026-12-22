"use client";

// Beban per alat (modalitas) — tiap alat punya ruang dan antrean sendiri, jadi petugas memilih alatnya
// dulu lalu melihat worklist alat itu saja. Kode modalitas (XR/US/CT/…) tampil sebagai teks netral;
// warna hanya dipakai untuk TAHAP order (bilah komposisi) dan CITO agar maknanya tetap satu.
// Wadah sempit: satu baris bergulir. Wadah lebar: membungkus ke baris berikutnya.

import { cn } from "@/lib/ui/utils";
import { labelModalitas, TAHAP, type BebanModalitas } from "./radLanding";

const URUT_BILAH = ["selesai", "ekspertise", "periksa", "belum"] as const;

export function KodeModalitas({ kode, className }: { kode: string; className?: string }) {
  return (
    <abbr
      title={labelModalitas(kode)}
      className={cn(
        "inline-flex h-5 min-w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 px-1 text-[10px] font-semibold tracking-wide text-slate-700 no-underline ring-1 ring-slate-200 ring-inset",
        className,
      )}
    >
      {kode}
    </abbr>
  );
}

export function DeretModalitas({
  beban, value, onChange,
}: {
  beban: readonly BebanModalitas[];
  value: string;
  onChange: (kode: string) => void;
}) {
  // Satu alat saja → tidak ada yang perlu dipilih (kecuali saringan alat sedang aktif).
  if (beban.length < 2 && value === "Semua") return null;
  return (
    <div
      role="group"
      aria-label="Saring menurut alat"
      className="relative -mx-1 flex gap-1.5 overflow-x-auto px-1 pt-0.5 pb-1.5 [scrollbar-width:thin] @3xl:flex-wrap @3xl:overflow-visible @3xl:pb-0.5"
    >
      {beban.map((b) => {
        const aktif = value === b.kode;
        const antre = b.per.belum + b.per.periksa;
        return (
          <button
            key={b.kode}
            type="button"
            aria-pressed={aktif}
            onClick={() => onChange(aktif ? "Semua" : b.kode)}
            className={cn(
              "flex w-48 shrink-0 flex-col gap-1.5 rounded-lg px-2.5 py-2 text-left shadow-xs ring-1 ring-inset transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              aktif ? "bg-teal-50 ring-teal-400" : "bg-white ring-slate-200 hover:bg-slate-50",
            )}
          >
            <span className="flex w-full items-center gap-1.5">
              <KodeModalitas kode={b.kode} className={cn(aktif && "bg-teal-700 text-white ring-teal-700")} />
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-800">{labelModalitas(b.kode)}</span>
              {b.cito > 0 && (
                <span className="rounded-md bg-rose-600 px-1 text-[10px] leading-4 font-semibold text-white tabular-nums">{b.cito} CITO</span>
              )}
              <span className="text-xs font-semibold text-slate-900 tabular-nums">
                {b.total}<span className="sr-only"> order</span>
              </span>
            </span>
            <span aria-hidden="true" className="flex h-1 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100">
              {URUT_BILAH.filter((t) => b.per[t] > 0).map((t) => (
                <span key={t} className={cn("h-full rounded-full transition-[flex-grow] duration-300 motion-reduce:transition-none", TAHAP[t].dot)} style={{ flexGrow: b.per[t], flexBasis: 0 }} />
              ))}
            </span>
            <span className="truncate text-[10px] text-slate-600 tabular-nums">
              {antre} antre · {b.per.ekspertise} ekspertise · {b.per.selesai} dirilis
            </span>
          </button>
        );
      })}
    </div>
  );
}
