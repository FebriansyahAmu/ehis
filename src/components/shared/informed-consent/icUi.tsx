"use client";

// Primitif kecil form persetujuan tindakan: label bidang, galat (ikon + teks), kartu radio.
// Galat hanya ditautkan ke aria-describedby saat tampil (lihat pemakai).

import type { ReactNode } from "react";
import { AlertCircle, Check } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/ui/utils";
import type { FieldIc } from "@/lib/informed-consent/aturanIc";

/** Perluasan area sentuh ke ±44 px di layar sentuh tanpa membesarkan tampilan. */
export const SENTUH = "relative pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2";

export const idField = (dasar: string, f: FieldIc) => `${dasar}-${f.replace(".", "-")}`;
export const idGalat = (dasar: string, f: FieldIc) => `${idField(dasar, f)}-galat`;

export function Galat({ id, pesan }: { id: string; pesan?: string }) {
  if (!pesan) return null;
  return (
    <p id={id} className="flex items-start gap-1 text-[11px] text-red-700">
      <AlertCircle role="img" aria-label="Galat" className="mt-px size-3 shrink-0" />
      {pesan}
    </p>
  );
}

export function Bidang({ label, wajib, htmlFor, petunjuk, children, galat, className }: {
  label: ReactNode; wajib?: boolean; htmlFor?: string; petunjuk?: ReactNode;
  children: ReactNode; galat?: ReactNode; className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <Label htmlFor={htmlFor} className="text-[11px] font-medium text-slate-600">
        {label}
        {wajib && <span aria-hidden="true" className="text-red-600">*</span>}
      </Label>
      {children}
      {petunjuk && <p className="text-[10.5px] leading-snug text-slate-500">{petunjuk}</p>}
      {galat}
    </div>
  );
}

const NADA = {
  sky: "bg-sky-50 ring-2 ring-sky-600 hover:bg-sky-50",
  emerald: "bg-emerald-50 ring-2 ring-emerald-600 hover:bg-emerald-50",
  red: "bg-red-50 ring-2 ring-red-600 hover:bg-red-50",
} as const;
const TITIK = { sky: "bg-sky-600", emerald: "bg-emerald-600", red: "bg-red-600" } as const;

/** Kartu radio (Radix item): terpilih = latar lembut + cincin + centang. */
export function KartuPilihan({ value, label, ket, dipilih, nada = "sky", ikon, disabled }: {
  value: string; label: string; ket?: string; dipilih: boolean;
  nada?: keyof typeof NADA; ikon?: ReactNode; disabled?: boolean;
}) {
  return (
    <RadioGroupPrimitive.Item
      value={value}
      disabled={disabled}
      className={cn(
        "flex min-w-0 items-start gap-2 rounded-md bg-white px-2.5 py-2 text-left ring-1 ring-slate-200 transition-[background-color,box-shadow]",
        "hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-50",
        dipilih && NADA[nada],
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full ring-1 ring-slate-300",
          dipilih && cn(TITIK[nada], "text-white ring-0"),
        )}
      >
        {dipilih && <Check className="size-2.5" strokeWidth={3} />}
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-1 text-[12px] font-medium text-slate-800">{ikon}{label}</span>
        {ket && <span className="mt-0.5 block text-[10.5px] leading-snug text-slate-500">{ket}</span>}
      </span>
    </RadioGroupPrimitive.Item>
  );
}

/** Kartu pembungkus seksi: judul + nomor langkah + isi. */
export function Seksi({ nomor, judul, ket, aksi, children }: {
  nomor: number; judul: string; ket?: ReactNode; aksi?: ReactNode; children: ReactNode;
}) {
  return (
    <section aria-labelledby={`seksi-ic-${nomor}`} className="rounded-xl bg-white shadow-xs ring-1 ring-slate-200">
      <header className="flex flex-wrap items-start gap-2 px-4 pb-2 pt-3">
        <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[10.5px] font-semibold tabular-nums text-white">
          {nomor}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={`seksi-ic-${nomor}`} className="text-[13px] font-semibold text-slate-900">{judul}</h3>
          {ket && <p className="text-[11px] leading-snug text-slate-500">{ket}</p>}
        </div>
        {aksi}
      </header>
      <div className="flex flex-col gap-3 px-4 pb-4">{children}</div>
    </section>
  );
}
