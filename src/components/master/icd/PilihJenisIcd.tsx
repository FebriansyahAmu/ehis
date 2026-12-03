"use client";

// Pemilih jenis katalog ICD = shadcn RadioGroup (Radix): 4 pilihan eksklusif selalu terlihat,
// panah keyboard berpindah antarpilihan. Grid 2 kolom = matriks kategori (diagnosis | prosedur)
// × sumber (baris WHO lalu IM Kemenkes). Nada terpilih mengikuti jenis (sky/amber/teal/orange);
// kelompok WHO/IM tetap tertulis sebagai lencana (bukan warna saja). Nama aksesibel = teks tampak
// ("ICD-10 IM …"), tanpa aria-label tandingan.
//   • "ringkas" — panel saringan daftar (chip satu baris).
//   • "kartu"   — langkah import & form detail (ikon + lencana + keterangan).

import { Check } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";
import type { IcdJenis } from "@/lib/master/icdMock";
import { JENIS_CFG, JENIS_LIST } from "./icdShared";

interface Props {
  value: IcdJenis;
  onChange: (j: IcdJenis) => void;
  /** id judul grup (aria-labelledby). */
  idLabel: string;
  varian?: "ringkas" | "kartu";
  disabled?: boolean;
}

export default function PilihJenisIcd({ value, onChange, idLabel, varian = "kartu", disabled }: Props) {
  const ringkas = varian === "ringkas";
  return (
    <RadioGroup
      value={value}
      onValueChange={(v) => onChange(v as IcdJenis)}
      aria-labelledby={idLabel}
      disabled={disabled}
      className={cn("grid grid-cols-2", ringkas ? "gap-1.5" : "gap-2")}
    >
      {JENIS_LIST.map((j) => {
        const cfg = JENIS_CFG[j];
        const Ikon = cfg.icon;
        return (
          <RadioGroupPrimitive.Item
            key={j}
            value={j}
            className={cn(
              "group/jenis relative flex min-w-0 text-left ring-1 ring-slate-200 ring-inset transition-colors",
              "hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600",
              "disabled:cursor-not-allowed disabled:opacity-60",
              ringkas ? "items-center gap-1.5 rounded-md bg-white px-2 py-1.5" : "items-start gap-2.5 rounded-lg bg-white p-2.5",
              cfg.checked,
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "grid shrink-0 place-items-center rounded-md",
                ringkas ? "size-5 [&_svg]:size-3" : "size-8 [&_svg]:size-4",
                cfg.bg, cfg.text,
              )}
            >
              <Ikon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className={cn("font-semibold text-slate-900", ringkas ? "text-[11px]" : "text-xs")}>
                  {cfg.short.replace(" IM", "")}
                </span>
                <span
                  className={cn(
                    "rounded px-1 py-px font-semibold ring-1 ring-inset",
                    ringkas ? "text-[9px]" : "text-[10px]",
                    cfg.kelompok === "IM" ? cn(cfg.bg, cfg.text, cfg.ring) : "bg-slate-50 text-slate-600 ring-slate-200",
                  )}
                >
                  {cfg.kelompok}
                </span>
              </span>
              {!ringkas && (
                <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{cfg.desc}</span>
              )}
            </span>
            {!ringkas && (
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ring-1 ring-slate-300 ring-inset transition-colors",
                  cfg.checkDot,
                )}
              >
                <Check className="hidden size-2.5 text-white group-data-[state=checked]/jenis:block" strokeWidth={3.5} />
              </span>
            )}
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroup>
  );
}
