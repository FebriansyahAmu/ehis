"use client";

// Primitif isian form Triase. Semua pilihan SELALU terlihat (2–6 opsi → radio, bukan dropdown):
//  · Pilihan  — pilihan tunggal (shadcn RadioGroup) bergaya tombol kecil; nilai yang menandakan
//               ancaman jiwa tersorot rose saat dipilih, sisanya satu gaya sky yang tenang.
//  · Centang  — pilihan ganda: checkbox native tersembunyi-visual di dalam <label> chip.
//  · Medan    — label di atas Input/Textarea + galat tertaut aria-describedby.
// Galat hanya tampil sesudah percobaan simpan (bukan tiap ketikan) dan hilang saat isian diperbaiki.

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { NILAI_KRITIS } from "./triaseForm";

const gabung = (...ids: (string | false | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

const CHIP = cn(
  "group/opsi relative inline-flex h-7 items-center gap-1 rounded-md bg-slate-100 px-2.5 text-xs text-slate-700 transition-colors outline-none",
  "hover:bg-slate-200/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
  "pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2",
  "disabled:cursor-not-allowed disabled:opacity-50",
);
const CHIP_PILIH = "data-[state=checked]:bg-sky-50 data-[state=checked]:font-medium data-[state=checked]:text-sky-900 data-[state=checked]:ring-1 data-[state=checked]:ring-sky-300 data-[state=checked]:ring-inset";
const CHIP_KRITIS = "data-[state=checked]:bg-rose-50 data-[state=checked]:font-medium data-[state=checked]:text-rose-900 data-[state=checked]:ring-1 data-[state=checked]:ring-rose-400 data-[state=checked]:ring-inset";

export function Legenda({ id, children, wajib }: { id?: string; children: ReactNode; wajib?: boolean }) {
  return (
    <legend id={id} className="mb-1.5 text-[11px] font-medium text-slate-600">
      {children}
      {wajib && <span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>}
    </legend>
  );
}

function Galat({ id, pesan }: { id: string; pesan?: string }) {
  if (!pesan) return null;
  return <p id={id} className="mt-1 text-[11px] font-medium text-rose-700">{pesan}</p>;
}

export function Pilihan({
  id, label, opsi, value, onChange, wajib = false, galat, disabled, className,
}: {
  id: string;
  label: string;
  opsi: readonly string[];
  value: string;
  onChange: (v: string) => void;
  wajib?: boolean;
  galat?: string;
  disabled?: boolean;
  className?: string;
}) {
  const idLeg = `${id}-leg`;
  return (
    // Pembungkus div (bukan fieldset): radiogroup sudah bernama lewat aria-labelledby, dan tombol
    // "Kosongkan" perlu sebaris dengan judul — legend wajib anak pertama fieldset.
    <div className={cn("min-w-0", className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <p id={idLeg} className="text-[11px] font-medium text-slate-600">
          {label}
          {wajib && <span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>}
        </p>
        {!wajib && value && !disabled && (
          <Button type="button" variant="link" size="xs" onClick={() => onChange("")} className="h-auto p-0 text-[10px] font-normal text-slate-500 hover:text-slate-800">
            Kosongkan<span className="sr-only"> {label.toLowerCase()}</span>
          </Button>
        )}
      </div>
      <RadioGroup
        id={id}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        aria-labelledby={idLeg}
        aria-required={wajib || undefined}
        aria-invalid={galat ? true : undefined}
        aria-describedby={gabung(galat && `${id}-galat`)}
        className="flex flex-wrap gap-1.5 pointer-coarse:gap-x-2 pointer-coarse:gap-y-3.5"
      >
        {opsi.map((o) => (
          <RadioGroupPrimitive.Item key={o} value={o} className={cn(CHIP, NILAI_KRITIS.has(o) ? CHIP_KRITIS : CHIP_PILIH, galat && "ring-1 ring-rose-200")}>
            <Check aria-hidden="true" className="hidden size-3 group-data-[state=checked]/opsi:block" />
            {o}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroup>
      <Galat id={`${id}-galat`} pesan={galat} />
    </div>
  );
}

export function Centang({
  id, label, opsi, values, onChange, disabled, className,
}: {
  id: string;
  label: string;
  opsi: readonly string[];
  values: readonly string[];
  onChange: (v: string[]) => void;
  disabled?: boolean;
  className?: string;
}) {
  const ubah = (o: string, on: boolean) => onChange(on ? [...values, o] : values.filter((v) => v !== o));
  return (
    <fieldset id={id} className={cn("min-w-0", className)} disabled={disabled}>
      <Legenda>{label}</Legenda>
      <div className="flex flex-wrap gap-1.5 pointer-coarse:gap-x-2 pointer-coarse:gap-y-3.5">
        {opsi.map((o) => {
          const on = values.includes(o);
          return (
            <label
              key={o}
              className={cn(
                CHIP,
                "cursor-pointer has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-1",
                on && "bg-sky-50 font-medium text-sky-900 ring-1 ring-sky-300 ring-inset hover:bg-sky-100",
              )}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={(e) => ubah(o, e.target.checked)} />
              {on && <Check aria-hidden="true" className="size-3" />}
              {o}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Medan({
  id, label, value, onChange, wajib = false, galat, placeholder, hint, banyakBaris = false, disabled, className, autoFocus,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  wajib?: boolean;
  galat?: string;
  placeholder?: string;
  hint?: string;
  banyakBaris?: boolean;
  disabled?: boolean;
  className?: string;
  autoFocus?: boolean;
}) {
  const props = {
    id,
    value,
    disabled,
    placeholder,
    autoFocus,
    required: wajib,
    "aria-invalid": galat ? true : undefined,
    "aria-describedby": gabung(hint && `${id}-hint`, galat && `${id}-galat`),
  };
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <label htmlFor={id} className="text-[11px] font-medium text-slate-600">
        {label}
        {wajib && <span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>}
      </label>
      {banyakBaris ? (
        <Textarea {...props} rows={2} onChange={(e) => onChange(e.target.value)} className="min-h-14 resize-y bg-white md:text-xs" />
      ) : (
        <Input {...props} onChange={(e) => onChange(e.target.value)} className="h-8 bg-white md:text-xs" />
      )}
      {hint && <p id={`${id}-hint`} className="text-[10px] text-slate-500">{hint}</p>}
      <Galat id={`${id}-galat`} pesan={galat} />
    </div>
  );
}
