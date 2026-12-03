"use client";

// Saringan panel daftar master ICD = dua shadcn RadioGroup (Radix; panah keyboard berpindah pilihan):
//   • Kategori — Diagnosis (ICD-10) | Prosedur (ICD-9-CM).
//   • Sumber   — Semua (WHO + IM berdampingan, baris IM berlabel) | WHO | IM Kemenkes.
// Default Semua: kode yang ada di dua katalog tampil dua baris, jadi WHO & IM bisa dibandingkan
// langsung. Nama aksesibel = teks tampak (tanpa aria-label tandingan).

import { BookText, Stethoscope } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";
import type { IcdKategori, IcdSumber } from "./icdShared";

const KATEGORI: { value: IcdKategori; label: string; sub: string; icon: typeof BookText; on: string; ikon: string }[] = [
  {
    value: "Diagnosis", label: "ICD-10", sub: "Diagnosis", icon: BookText,
    on: "data-[state=checked]:bg-sky-50 data-[state=checked]:ring-2 data-[state=checked]:ring-sky-500",
    ikon: "bg-sky-50 text-sky-700",
  },
  {
    value: "Prosedur", label: "ICD-9-CM", sub: "Prosedur", icon: Stethoscope,
    on: "data-[state=checked]:bg-amber-50 data-[state=checked]:ring-2 data-[state=checked]:ring-amber-500",
    ikon: "bg-amber-50 text-amber-700",
  },
];

const SUMBER: { value: IcdSumber; label: string }[] = [
  { value: "Semua", label: "Semua" },
  { value: "WHO", label: "WHO" },
  { value: "IM", label: "IM" },
];

const ITEM = cn(
  "relative flex min-w-0 items-center ring-1 ring-slate-200 ring-inset transition-colors",
  "hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600",
);

export default function SaringIcd({
  kategori, sumber, onKategoriChange, onSumberChange, idKategori, idSumber,
}: {
  kategori: IcdKategori;
  sumber: IcdSumber;
  onKategoriChange: (k: IcdKategori) => void;
  onSumberChange: (s: IcdSumber) => void;
  /** id judul grup (aria-labelledby). */
  idKategori: string;
  idSumber: string;
}) {
  const imNada = kategori === "Diagnosis"
    ? "data-[state=checked]:bg-teal-50 data-[state=checked]:text-teal-800 data-[state=checked]:ring-teal-500"
    : "data-[state=checked]:bg-orange-50 data-[state=checked]:text-orange-800 data-[state=checked]:ring-orange-500";

  return (
    <div className="flex flex-col gap-2.5">
      <div>
        <p id={idKategori} className="mb-1 text-[10px] font-semibold text-slate-500">Kategori</p>
        <RadioGroup
          value={kategori}
          onValueChange={(v) => onKategoriChange(v as IcdKategori)}
          aria-labelledby={idKategori}
          className="grid grid-cols-2 gap-1.5"
        >
          {KATEGORI.map((k) => {
            const Ikon = k.icon;
            return (
              <RadioGroupPrimitive.Item
                key={k.value}
                value={k.value}
                className={cn(ITEM, "gap-1.5 rounded-md bg-white px-2 py-1.5 text-left", k.on)}
              >
                <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center rounded-md [&_svg]:size-3", k.ikon)}>
                  <Ikon />
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block text-[11px] font-semibold text-slate-900">{k.label}</span>
                  <span className="block text-[9.5px] text-slate-500">{k.sub}</span>
                </span>
              </RadioGroupPrimitive.Item>
            );
          })}
        </RadioGroup>
      </div>

      <div>
        <p id={idSumber} className="mb-1 text-[10px] font-semibold text-slate-500">Sumber kode</p>
        <RadioGroup
          value={sumber}
          onValueChange={(v) => onSumberChange(v as IcdSumber)}
          aria-labelledby={idSumber}
          className="grid grid-cols-3 gap-1"
        >
          {SUMBER.map((s) => (
            <RadioGroupPrimitive.Item
              key={s.value}
              value={s.value}
              className={cn(
                ITEM,
                "justify-center rounded-md bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-600",
                "data-[state=checked]:ring-2",
                s.value === "IM"
                  ? imNada
                  : "data-[state=checked]:bg-slate-800 data-[state=checked]:text-white data-[state=checked]:ring-slate-800",
              )}
            >
              {s.label}
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroup>
        <p className="mt-1 text-[9.5px] leading-snug text-slate-400">
          {sumber === "Semua"
            ? "Kode WHO & IM Kemenkes berdampingan; baris IM berlabel."
            : sumber === "IM"
              ? "Hanya katalog IM Kemenkes (dasar koding iDRG)."
              : "Hanya katalog WHO (SatuSehat)."}
        </p>
      </div>
    </div>
  );
}
