"use client";

// Penanda temuan kritis pada laporan: grup tombol pilih-banyak (aria-pressed) + isian bebas untuk temuan
// di luar daftar. Pelaporan ke dokter pengirim dicatat di dialog penerbitan.

import { useId } from "react";
import { Check, Siren } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import { TEMUAN_KRITIS } from "../radDetail";

export function PilihKritis({ nilai, lain, onUbah, onUbahLain }: {
  nilai: readonly string[];
  lain: string;
  onUbah: (v: string[]) => void;
  onUbahLain: (v: string) => void;
}) {
  const uid = useId();
  const n = nilai.length + (lain.trim() ? 1 : 0);
  return (
    <fieldset className={cn("rounded-lg p-3 ring-1 transition-colors ring-inset", n > 0 ? "bg-rose-50/60 ring-rose-200" : "bg-slate-50/70 ring-slate-200")}>
      <legend className="sr-only">Temuan kritis</legend>
      <p aria-hidden="true" className={cn("flex items-center gap-1.5 text-xs font-medium", n > 0 ? "text-rose-900" : "text-slate-800")}>
        <Siren className={cn("size-3.5", n > 0 ? "text-rose-600" : "text-slate-400")} />
        Temuan kritis
        {n > 0 && <span className="rounded-full bg-rose-600 px-1.5 text-[10px] font-semibold text-white tabular-nums">{n}</span>}
      </p>
      <p id={`${uid}-ket`} className="mt-0.5 text-[11px] text-muted-foreground">
        Tandai bila ada. Sebelum laporan dirilis, temuan ini dilaporkan langsung ke dokter pengirim.
      </p>
      <div role="group" aria-label="Pilih temuan kritis" aria-describedby={`${uid}-ket`} className="mt-2 flex flex-wrap gap-1.5">
        {TEMUAN_KRITIS.map((k) => {
          const aktif = nilai.includes(k);
          return (
            <button
              key={k}
              type="button"
              aria-pressed={aktif}
              onClick={() => onUbah(aktif ? nilai.filter((x) => x !== k) : [...nilai, k])}
              className={cn(
                SENTUH,
                "inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium ring-1 transition-colors ring-inset",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700",
                aktif ? "bg-rose-600 text-white ring-rose-600 hover:bg-rose-700" : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50",
              )}
            >
              {aktif && <Check aria-hidden="true" className="size-3" />}
              {k}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <label htmlFor={`${uid}-lain`} className="text-[11px] text-slate-600">Temuan kritis lain</label>
        <Input
          id={`${uid}-lain`}
          value={lain}
          maxLength={120}
          onChange={(e) => onUbahLain(e.target.value)}
          autoComplete="off"
          className="h-7 min-w-0 flex-1 basis-48 bg-white text-xs md:text-xs"
        />
      </div>
    </fieldset>
  );
}
