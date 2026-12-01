"use client";

// Pilihan jenis penjamin = shadcn RadioGroup (Radix) — 4 pilihan eksklusif selalu terlihat, panah
// keyboard berpindah antarpilihan. Tiap opsi bergaya kartu ringkas: kotak ikon bernada + label +
// keterangan. Terpilih = cincin emerald + centang; jenis yang sedang berlaku = lencana "Saat ini"
// (teks, bukan warna saja). Grid 2 kolom → 4 kolom saat wadah lebar.

import { Check } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";
import { PENJAMIN_OPTS, type PenjaminType } from "./penjaminConfig";

export function PilihJenisPenjamin({
  idLabel, value, current, onChange, disabled,
}: {
  /** id judul grup (aria-labelledby). */
  idLabel: string;
  value: PenjaminType;
  current: PenjaminType;
  onChange: (t: PenjaminType) => void;
  disabled?: boolean;
}) {
  return (
    // Wadah sendiri: lebar kolom isian (bukan seluruh tab) yang menentukan jumlah kolom kartu.
    <div className="@container">
    <RadioGroup
      value={value}
      onValueChange={(v) => onChange(v as PenjaminType)}
      aria-labelledby={idLabel}
      disabled={disabled}
      className="grid grid-cols-1 gap-2 @md:grid-cols-2 @3xl:grid-cols-4"
    >
      {PENJAMIN_OPTS.map((o) => {
        const Ikon = o.icon;
        const saatIni = current === o.id;
        return (
          <RadioGroupPrimitive.Item
            key={o.id}
            value={o.id}
            className={cn(
              "group/jenis relative flex min-w-0 items-start gap-2.5 rounded-lg bg-slate-50 p-2.5 text-left ring-1 ring-slate-200 ring-inset transition-colors",
              "hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
              "disabled:cursor-not-allowed disabled:opacity-60",
              "data-[state=checked]:bg-emerald-50/70 data-[state=checked]:ring-2 data-[state=checked]:ring-emerald-500",
            )}
          >
            <span aria-hidden="true" className={cn("grid size-8 shrink-0 place-items-center rounded-md [&_svg]:size-4", o.ikon)}>
              <Ikon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="text-xs font-semibold text-slate-900">{o.label}</span>
                {saatIni && (
                  <span className="rounded bg-white px-1 py-px text-[10px] font-medium text-slate-600 ring-1 ring-slate-200 ring-inset">
                    Saat ini
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{o.sub}</span>
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ring-1 ring-slate-300 ring-inset transition-colors",
                "group-data-[state=checked]/jenis:bg-emerald-600 group-data-[state=checked]/jenis:ring-emerald-600",
              )}
            >
              <Check className="hidden size-2.5 text-white group-data-[state=checked]/jenis:block" strokeWidth={3.5} />
            </span>
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroup>
    </div>
  );
}
