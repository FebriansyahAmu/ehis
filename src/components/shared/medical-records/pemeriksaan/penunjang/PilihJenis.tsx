"use client";

// Pemilih jenis pemeriksaan — RadioGroup (satu tab-stop, panah untuk berpindah) bergaya kartu kecil:
// ikon · nama singkat · jumlah hasil tersimpan · titik bila ada draf belum disimpan.

import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";
import { FORM_PENUNJANG } from "@/lib/pemeriksaan/penunjang";
import { IKON_JENIS, SENTUH } from "./penunjangUi";

export function PilihJenis({
  value, onChange, jumlahTersimpan, adaDraf,
}: {
  value: string;
  onChange: (jenis: string) => void;
  jumlahTersimpan: Map<string, number>;
  adaDraf: (jenis: string) => boolean;
}) {
  return (
    <div className="relative -mx-1 overflow-x-auto px-1 pb-1">
      <RadioGroup value={value} onValueChange={onChange} aria-label="Jenis pemeriksaan penunjang" className="flex w-max gap-1.5">
        {FORM_PENUNJANG.map((f) => {
          const Ikon = IKON_JENIS[f.jenis] ?? IKON_JENIS.Lainnya;
          const n = jumlahTersimpan.get(f.jenis) ?? 0;
          const aktif = value === f.jenis;
          const draf = !aktif && adaDraf(f.jenis);
          return (
            <RadioGroupPrimitive.Item
              key={f.jenis}
              value={f.jenis}
              aria-label={`${f.judul}${n ? `, ${n} hasil tersimpan` : ""}${draf ? ", ada isian belum disimpan" : ""}`}
              className={cn(
                "group relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium outline-none transition-colors",
                "focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1",
                SENTUH,
                aktif
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-800",
              )}
            >
              <Ikon aria-hidden className={cn("size-3.5", aktif ? "text-indigo-100" : "text-slate-400 group-hover:text-indigo-500")} />
              {f.singkat}
              {n > 0 && (
                <span aria-hidden className={cn("rounded-full px-1.5 text-[10px] tabular-nums", aktif ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500")}>{n}</span>
              )}
              {draf && <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-amber-500 ring-2 ring-white" />}
            </RadioGroupPrimitive.Item>
          );
        })}
      </RadioGroup>
    </div>
  );
}
