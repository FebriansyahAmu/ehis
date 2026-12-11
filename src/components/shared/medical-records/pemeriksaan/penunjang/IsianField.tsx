"use client";

// Satu isian katalog penunjang → kontrol shadcn. Angka = input teks `inputmode="decimal"` (koma/titik,
// tanpa spinner) + satuan + rentang normal; pilihan = RadioGroup bergaya chip xs; pilihan ganda =
// tombol `aria-pressed`; teks = Input/Textarea. Galat rentang hanya tampil setelah isian ditinggalkan.

import { useId, useState } from "react";
import { Check, X } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import type {
  DefIsian, IsianAngka, IsianMulti, IsianPilih, IsianTeks, KonteksPasien, Nilai,
} from "@/lib/pemeriksaan/penunjang";
import { fmt, nadaAngka, teksRentang } from "@/lib/pemeriksaan/penunjang/bantu";
import { NADA_TERPILIH, SENTUH } from "./penunjangUi";

const LEBAR: Record<number, string> = {
  1: "col-span-3 @lg:col-span-2 @2xl:col-span-1",
  2: "col-span-6 @md:col-span-3 @2xl:col-span-2",
  3: "col-span-6 @md:col-span-3",
  6: "col-span-6",
};

export function kelasLebar(def: DefIsian): string {
  return LEBAR[def.lebar ?? 2];
}

const labelCls = "text-[11px] font-medium text-slate-600";

// ── Angka ─────────────────────────────────────────────────────────────────────

/** Angka → teks isian (koma desimal, TANPA pemisah ribuan agar bisa diparse balik). */
export function teksAngka(v: number | undefined): string {
  return v === undefined ? "" : String(v).replace(".", ",");
}

export function parseAngka(s: string): number | null {
  const t = s.trim().replace(/\s/g, "").replace(",", ".");
  if (!t) return null;
  if (!/^-?\d+(\.\d+)?$/.test(t)) return Number.NaN;
  return Number(t);
}

export function AngkaField({
  def, value, onChange, konteks, ringkas = false, labelTersembunyi = false,
}: {
  def: IsianAngka;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  konteks: KonteksPasien;
  /** Tanpa teks bantuan (dipakai di tabel / audiogram). */
  ringkas?: boolean;
  labelTersembunyi?: boolean;
}) {
  const id = useId();
  const [teks, setTeks] = useState(teksAngka(value));
  const [nilaiLalu, setNilaiLalu] = useState(value);
  const [disentuh, setDisentuh] = useState(false);
  // Sinkron bila nilai diganti dari luar (reset draf) — pola "sesuaikan state saat render".
  if (value !== nilaiLalu) {
    setNilaiLalu(value);
    const p = parseAngka(teks);
    if (p !== value && !(p === null && value === undefined)) setTeks(teksAngka(value));
  }

  const p = parseAngka(teks);
  const salahFormat = p !== null && Number.isNaN(p);
  const luarBatas = p !== null && !Number.isNaN(p) && (p < def.min || p > def.max);
  const galat = salahFormat ? "Masukkan angka (koma untuk desimal)" : luarBatas ? `Rentang ${fmt(def.min)}–${fmt(def.max)}${def.satuan ? ` ${def.satuan}` : ""}` : null;
  const tampilGalat = disentuh && !!galat;
  const nada = value !== undefined ? nadaAngka(def, value, konteks) : undefined;
  const rentang = teksRentang(def, konteks);
  const idBantu = `${id}-bantu`;
  const idGalat = `${id}-galat`;

  function ubah(s: string) {
    setTeks(s);
    const n = parseAngka(s);
    if (n === null) onChange(undefined);
    else if (!Number.isNaN(n) && n >= def.min && n <= def.max) onChange(n);
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={id} className={cn(labelCls, labelTersembunyi && "sr-only")}>{def.label}</Label>
      <div className="relative">
        <Input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="next"
          value={teks}
          onChange={(e) => ubah(e.target.value)}
          onBlur={() => setDisentuh(true)}
          aria-invalid={tampilGalat}
          aria-describedby={[!ringkas && (rentang || def.bantuan) && idBantu, tampilGalat && idGalat].filter(Boolean).join(" ") || undefined}
          className={cn(
            "h-8 bg-white text-xs tabular-nums",
            def.satuan && "pr-14",
            nada === "waspada" && !tampilGalat && "border-amber-300 bg-amber-50/40",
          )}
        />
        {def.satuan && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[10px] text-slate-400">{def.satuan}</span>
        )}
      </div>
      {tampilGalat ? (
        <p id={idGalat} className="text-[10px] text-rose-600">{galat}</p>
      ) : !ringkas && (rentang || def.bantuan) ? (
        <p id={idBantu} className={cn("text-[10px] leading-snug", nada === "waspada" ? "text-amber-700" : "text-slate-400")}>
          {nada === "waspada" && rentang ? `Di luar normal · ${rentang}` : [rentang, def.bantuan].filter(Boolean).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}

// ── Pilihan tunggal ───────────────────────────────────────────────────────────

export function PilihField({ def, value, onChange }: { def: IsianPilih; value: string; onChange: (v: string | undefined) => void }) {
  const id = useId();
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className={cn(labelCls, "flex min-h-5 items-center gap-1")}>
        <span id={`${id}-l`}>{def.label}</span>
        {value && (
          <Button type="button" variant="ghost" size="icon-xs" onClick={() => onChange(undefined)} className={cn("size-5 text-slate-400 hover:text-slate-700", SENTUH)} aria-label={`Kosongkan ${def.label}`}>
            <X />
          </Button>
        )}
      </legend>
      <RadioGroup
        value={value}
        onValueChange={onChange}
        aria-labelledby={`${id}-l`}
        aria-describedby={def.bantuan ? `${id}-b` : undefined}
        className="flex flex-wrap gap-1.5 pointer-coarse:gap-y-3"
      >
        {def.opsi.map((o) => (
          <RadioGroupPrimitive.Item
            key={o.v}
            value={o.v}
            className={cn(
              buttonVariants({ variant: "secondary", size: "xs" }),
              "group/opsi h-7 bg-slate-100 px-2.5 font-normal text-slate-700 hover:bg-slate-200/70 has-[>svg]:px-2.5",
              "focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1",
              SENTUH,
              o.v === value && NADA_TERPILIH[o.nada ?? "netral"],
            )}
          >
            <Check aria-hidden className="hidden size-3 group-data-[state=checked]/opsi:block" />
            {o.label}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroup>
      {def.bantuan && <p id={`${id}-b`} className="text-[10px] leading-snug text-slate-400">{def.bantuan}</p>}
    </fieldset>
  );
}

// ── Pilihan ganda ─────────────────────────────────────────────────────────────

export function MultiField({ def, value, onChange }: { def: IsianMulti; value: string[]; onChange: (v: string[] | undefined) => void }) {
  const id = useId();
  function toggle(v: string) {
    let next: string[];
    if (value.includes(v)) next = value.filter((x) => x !== v);
    else if (def.eksklusif && v === def.eksklusif) next = [v];
    else next = [...value.filter((x) => x !== def.eksklusif), v];
    onChange(next.length ? next : undefined);
  }
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend id={`${id}-l`} className={labelCls}>
        {def.label}
        <span className="ml-1 font-normal text-slate-400">· boleh lebih dari satu</span>
      </legend>
      <div role="group" aria-labelledby={`${id}-l`} aria-describedby={def.bantuan ? `${id}-b` : undefined} className="flex flex-wrap gap-1.5 pointer-coarse:gap-y-3">
        {def.opsi.map((o) => {
          const aktif = value.includes(o.v);
          return (
            <button
              key={o.v}
              type="button"
              aria-pressed={aktif}
              onClick={() => toggle(o.v)}
              className={cn(
                buttonVariants({ variant: "secondary", size: "xs" }),
                "h-7 bg-slate-100 px-2.5 font-normal text-slate-700 hover:bg-slate-200/70",
                "focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1",
                SENTUH,
                aktif && NADA_TERPILIH[o.nada ?? "netral"],
              )}
            >
              {aktif && <Check aria-hidden className="size-3" />}
              {o.label}
            </button>
          );
        })}
      </div>
      {def.bantuan && <p id={`${id}-b`} className="text-[10px] leading-snug text-slate-400">{def.bantuan}</p>}
    </fieldset>
  );
}

// ── Teks ──────────────────────────────────────────────────────────────────────

export function TeksField({ def, value, onChange }: { def: IsianTeks; value: string; onChange: (v: string | undefined) => void }) {
  const id = useId();
  const props = {
    id,
    value,
    maxLength: def.maks ?? 1000,
    placeholder: def.placeholder,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value === "" ? undefined : e.target.value),
    className: "bg-white text-xs",
  };
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={id} className={labelCls}>{def.label}</Label>
      {def.baris && def.baris > 1
        ? <Textarea {...props} rows={def.baris} className={cn(props.className, "min-h-0 field-sizing-content leading-relaxed")} />
        : <Input {...props} autoComplete="off" className={cn(props.className, "h-8")} />}
    </div>
  );
}

// ── Dispatcher ────────────────────────────────────────────────────────────────

export function IsianField({
  def, value, onChange, konteks,
}: {
  def: Exclude<DefIsian, { tipe: "tabel" }>;
  value: Nilai | undefined;
  onChange: (v: Nilai | undefined) => void;
  konteks: KonteksPasien;
}) {
  switch (def.tipe) {
    case "angka":
      return <AngkaField def={def} value={typeof value === "number" ? value : undefined} onChange={onChange} konteks={konteks} />;
    case "pilih":
      return <PilihField def={def} value={typeof value === "string" ? value : ""} onChange={onChange} />;
    case "multi":
      return <MultiField def={def} value={Array.isArray(value) ? (value as string[]) : []} onChange={onChange} />;
    case "teks":
      return <TeksField def={def} value={typeof value === "string" ? value : ""} onChange={onChange} />;
  }
}
