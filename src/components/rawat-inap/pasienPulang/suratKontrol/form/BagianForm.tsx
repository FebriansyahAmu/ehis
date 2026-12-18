"use client";

// Satu bagian form surat kontrol bergaya stepper vertikal: penanda bernomor di kiri (✓ saat terisi,
// merah saat galat) + garis penghubung ke bagian berikutnya. `grup` = bagian berisi pilihan radio →
// dirender sebagai <fieldset> dengan judul di <legend> (legend = anak pertama).

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/ui/utils";

export default function BagianForm({
  id, no, judul, ket, selesai, galat, ringkas, opsional, grup, aksi, children,
}: {
  id: string;
  no: number;
  judul: string;
  ket?: ReactNode;
  selesai: boolean;
  galat?: string;
  /** Nilai terpilih ringkas — tampil di kepala bagian. */
  ringkas?: ReactNode;
  opsional?: boolean;
  grup?: boolean;
  /** Kontrol kecil di bawah judul, di luar <legend> (mis. pencarian). */
  aksi?: ReactNode;
  children: ReactNode;
}) {
  const Wadah = grup ? "fieldset" : "div";
  const Judul = grup ? "legend" : "div";
  return (
    <li className="relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 pb-6 last:pb-0">
      <span aria-hidden="true" className="garis absolute top-8 bottom-1 left-[13px] w-px bg-slate-200" />
      <span aria-hidden="true" className={cn(
        "relative z-10 flex size-7 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ring-2 transition-colors duration-200",
        galat ? "bg-red-50 text-red-700 ring-red-300"
          : selesai ? "bg-emerald-600 text-white ring-emerald-600"
          : "bg-white text-slate-500 ring-slate-200",
      )}>
        {selesai && !galat ? <Check className="size-3.5" /> : no}
      </span>

      <Wadah
        id={id} className="min-w-0"
        aria-describedby={galat ? `${id}-galat` : undefined}
      >
        <Judul className="mb-2.5 flex w-full items-start p-0">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span id={`${id}-judul`} className="text-xs font-semibold text-slate-800">{judul}</span>
              {opsional
                ? <span className="text-[10px] text-slate-500">Opsional</span>
                : <span className="text-[10px] text-red-600"><span aria-hidden="true">*</span><span className="sr-only">wajib</span></span>}
              {ringkas && (
                <span className="inline-flex max-w-full items-center truncate rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200 animate-in fade-in-0 duration-200 motion-reduce:animate-none">
                  {ringkas}
                </span>
              )}
            </span>
            {ket && <span className="mt-0.5 block text-[11px] text-slate-500">{ket}</span>}
          </span>
        </Judul>
        {aksi && <div className="mb-2.5">{aksi}</div>}
        {children}
        {galat && (
          <p id={`${id}-galat`} className="mt-2 text-[11px] text-red-700">
            <span className="sr-only">Galat: </span>{galat}
          </p>
        )}
      </Wadah>
    </li>
  );
}
