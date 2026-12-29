"use client";

// Stepper horizontal bagian triase (di bawah kepala dialog). Tiap langkah = tombol lompat ke bagian;
// langkah yang sedang dikerjakan (mengikuti gulir isi) disorot sky + aria-current="step", bagian
// lengkap bertanda centang emerald dan garis penghubungnya ikut hijau. Kanan: progres isian wajib
// (bilah sky → emerald saat lengkap). Wadah sempit: label hanya untuk langkah aktif, progres jadi
// garis tipis di tepi bawah.

import { Check } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { BAGIAN, type Bagian } from "./triaseForm";

export function StepperTriase({
  aktif, lengkap, terisi, total, onLompat,
}: {
  aktif: Bagian;
  lengkap: (b: Bagian) => boolean;
  terisi: number;
  total: number;
  onLompat: (b: Bagian) => void;
}) {
  const persen = total > 0 ? Math.round((terisi / total) * 100) : 0;
  const penuh = terisi === total;

  return (
    <nav aria-label="Bagian triase" className="relative shrink-0 border-b border-slate-100 bg-linear-to-b from-sky-50/70 to-white px-3 py-2">
      <div className="flex items-center gap-4">
        <ol className="relative flex min-w-0 flex-1 items-center overflow-x-auto">
          {BAGIAN.map((b, i) => {
            const ok = lengkap(b.id);
            const sedang = b.id === aktif;
            const akhir = i === BAGIAN.length - 1;
            return (
              <li key={b.id} className={cn("flex items-center", !akhir && "flex-1")}>
                <button
                  type="button"
                  onClick={() => onLompat(b.id)}
                  aria-current={sedang ? "step" : undefined}
                  className={cn(
                    "flex h-7 shrink-0 items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1 text-xs transition-colors outline-none",
                    "focus-visible:ring-2 focus-visible:ring-ring",
                    sedang
                      ? "bg-white text-sky-900 shadow-xs ring-1 ring-sky-200"
                      : ok
                        ? "text-emerald-800 hover:bg-white/80"
                        : "text-slate-600 hover:bg-white/80 hover:text-slate-900",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums transition-colors",
                      ok
                        ? "bg-emerald-500 text-white"
                        : sedang
                          ? "bg-sky-600 text-white ring-3 ring-sky-100"
                          : "bg-white text-slate-500 ring-1 ring-slate-300",
                    )}
                  >
                    {ok ? <Check className="size-3" strokeWidth={3} /> : i + 1}
                  </span>
                  <span className={cn("font-medium whitespace-nowrap", !sedang && "sr-only sm:not-sr-only")}>{b.label}</span>
                  <span className="sr-only">{ok ? " — lengkap" : " — belum lengkap"}</span>
                </button>
                {!akhir && (
                  <span
                    aria-hidden="true"
                    className={cn("mx-1.5 h-0.5 min-w-3 flex-1 rounded-full transition-colors", ok ? "bg-emerald-300" : "bg-slate-200")}
                  />
                )}
              </li>
            );
          })}
        </ol>

        <div className="hidden w-36 shrink-0 sm:block">
          <p className="flex items-baseline justify-between text-[11px] tabular-nums">
            <span className={cn("font-medium", penuh ? "text-emerald-700" : "text-slate-700")}>
              {terisi}/{total} isian wajib
            </span>
            <span className="text-slate-400">{persen}%</span>
          </p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <div
              className={cn("h-full rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none", penuh ? "bg-emerald-500" : "bg-sky-600")}
              style={{ width: `${persen}%` }}
            />
          </div>
        </div>
      </div>

      {/* Wadah sempit: progres = garis tipis di tepi bawah. */}
      <div className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-100 sm:hidden" aria-hidden="true">
        <div className={cn("h-full transition-[width] duration-300 motion-reduce:transition-none", penuh ? "bg-emerald-500" : "bg-sky-600")} style={{ width: `${persen}%` }} />
      </div>
    </nav>
  );
}
