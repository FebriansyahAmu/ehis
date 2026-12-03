"use client";

// Pemilih jenis katalog ICD = shadcn RadioGroup (Radix): 4 pilihan eksklusif selalu terlihat,
// panah keyboard berpindah antarpilihan. Grid 2 kolom = matriks kategori (diagnosis | prosedur)
// × sumber (baris WHO lalu IM Kemenkes). Nada terpilih mengikuti jenis (sky/amber/teal/orange);
// kelompok WHO/IM tetap tertulis sebagai lencana (bukan warna saja). Nama aksesibel = teks tampak
// ("ICD-10 IM …"), tanpa aria-label tandingan. Dipakai langkah import & form detail (kartu: ikon +
// lencana + keterangan). Panel saringan daftar memakai SaringIcd (kategori × sumber).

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
  disabled?: boolean;
}

export default function PilihJenisIcd({ value, onChange, idLabel, disabled }: Props) {
  return (
    <RadioGroup
      value={value}
      onValueChange={(v) => onChange(v as IcdJenis)}
      aria-labelledby={idLabel}
      disabled={disabled}
      className="grid grid-cols-2 gap-2"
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
              "items-start gap-2.5 rounded-lg bg-white p-2.5",
              cfg.checked,
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-md [&_svg]:size-4",
                cfg.bg, cfg.text,
              )}
            >
              <Ikon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="text-xs font-semibold text-slate-900">
                  {cfg.short.replace(" IM", "")}
                </span>
                <span
                  className={cn(
                    "rounded px-1 py-px text-[10px] font-semibold ring-1 ring-inset",
                    cfg.kelompok === "IM" ? cn(cfg.bg, cfg.text, cfg.ring) : "bg-slate-50 text-slate-600 ring-slate-200",
                  )}
                >
                  {cfg.kelompok}
                </span>
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{cfg.desc}</span>
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ring-1 ring-slate-300 ring-inset transition-colors",
                cfg.checkDot,
              )}
            >
              <Check className="hidden size-2.5 text-white group-data-[state=checked]/jenis:block" strokeWidth={3.5} />
            </span>
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroup>
  );
}
