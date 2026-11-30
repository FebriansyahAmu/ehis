"use client";

// Input bilangan bulat dengan tombol −/+ (pengganti <input type="number"> bawaan yang spinner-nya
// kecil & tak konsisten antarbrowser). Teks + inputMode="numeric" agar papan ketik angka muncul di
// ponsel; karakter selain digit (dan "-" di depan bila boleh negatif) dibuang saat diketik.
// Komponen shadcn: Input · Button.

import type { ComponentProps } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/ui/utils";

export const MEDAN_INPUT =
  "h-8 rounded-lg border-0 bg-slate-100 text-xs shadow-none focus-visible:bg-white focus-visible:ring-ring/40 md:text-xs aria-invalid:bg-rose-50 aria-invalid:ring-1 aria-invalid:ring-rose-300";

export function InputAngka({
  value,
  onChange,
  bolehNegatif = false,
  min,
  label,
  className,
  ...rest
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "min"> & {
  value: string;
  onChange: (v: string) => void;
  bolehNegatif?: boolean;
  min?: number;
  /** Nama medan untuk label tombol −/+ (mis. "ROP"). */
  label: string;
}) {
  const bersihkan = (v: string) => {
    const neg = bolehNegatif && v.trimStart().startsWith("-");
    const digit = v.replace(/\D/g, "");
    return neg ? `-${digit}` : digit;
  };
  const langkah = (d: number) => {
    const n = Number(value);
    const dasar = Number.isFinite(n) && value !== "" && value !== "-" ? n : 0;
    let hasil = dasar + d;
    if (min !== undefined) hasil = Math.max(min, hasil);
    if (!bolehNegatif) hasil = Math.max(0, hasil);
    onChange(String(hasil));
  };

  return (
    <div className="flex items-center gap-1">
      <Button type="button" variant="ghost" size="icon-xs" onClick={() => langkah(-1)} aria-label={`Kurangi ${label}`} className="shrink-0">
        <Minus aria-hidden="true" />
      </Button>
      <Input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(bersihkan(e.target.value))}
        className={cn(MEDAN_INPUT, "min-w-0 flex-1 text-right font-semibold tabular-nums", className)}
        {...rest}
      />
      <Button type="button" variant="ghost" size="icon-xs" onClick={() => langkah(1)} aria-label={`Tambah ${label}`} className="shrink-0">
        <Plus aria-hidden="true" />
      </Button>
    </div>
  );
}
