"use client";

// Potongan form Pendaftaran Pasien Baru (dipakai keempat langkah):
// • Medan — label di atas kontrol + petunjuk tetap + galat; aria-invalid/aria-describedby hanya
//   selama galat tampil (validasi saat Lanjut/Simpan, galat hilang begitu isian diubah).
// • PilihanRadio — pilihan ≤ ~10 opsi yang SELALU terlihat (chip / kartu), Radix RadioGroup: satu
//   tab-stop, panah untuk berpindah — pengganti dropdown bawaan.
// • InputTanggalLahir — tanggal lahir DIKETIK (DD/MM/YYYY, papan angka) — bukan date picker; dibaca
//   saat keluar isian / Enter, pratinjau tanggal + umur selama mengetik.
// Komponen shadcn: Input · Label (gaya) + Radix RadioGroup.

import { useState, type ReactNode } from "react";
import { Check, type LucideIcon } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/ui/utils";
import { formatUmur, keTeksTanggal, uraiTanggalLahir, type AlergiItem, type FormState, type Medan as NamaMedan } from "./pasienBaruTypes";

export type Ch = (field: NamaMedan, value: string | string[] | AlergiItem[]) => void;

/** Isian teks: font ≥ 16px di ponsel (cegah zoom iOS), latar abu → putih saat fokus. */
export const MEDAN_INPUT =
  "h-9 rounded-lg border-0 bg-slate-100 text-base shadow-none placeholder:text-muted-foreground/60 focus-visible:bg-white focus-visible:ring-ring/40 md:text-sm aria-invalid:bg-rose-50 aria-invalid:ring-1 aria-invalid:ring-rose-300";

const gabung = (...ids: (string | false | null | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

export function Bagian({ judul, ket, children, aksi }: { judul: string; ket?: string; children: ReactNode; aksi?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold">{judul}</h4>
          {ket && <p className="text-[11px] text-muted-foreground">{ket}</p>}
        </div>
        {aksi}
      </div>
      {children}
    </section>
  );
}

export function Medan({
  id,
  label,
  wajib = false,
  hint,
  galat,
  className,
  children,
}: {
  id: string;
  label: string;
  wajib?: boolean;
  hint?: ReactNode;
  galat?: string;
  className?: string;
  /** (aria-describedby, sedang salah) → kontrol isian. */
  children: (desc: string | undefined, salah: true | undefined) => ReactNode;
}) {
  const idHint = `${id}-hint`;
  const idGalat = `${id}-galat`;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <label htmlFor={id} className="text-[11px] font-medium text-slate-600">
        {label}
        {wajib && (
          <span aria-hidden="true" className="ml-0.5 text-rose-600">
            *
          </span>
        )}
      </label>
      {children(gabung(hint && idHint, galat && idGalat), galat ? true : undefined)}
      {hint && (
        <p id={idHint} className="text-[11px] text-muted-foreground">
          {hint}
        </p>
      )}
      {galat && (
        <p id={idGalat} className="text-[11px] text-rose-700">
          {galat}
        </p>
      )}
    </div>
  );
}

export interface OpsiRadio {
  value: string;
  label: string;
  ket?: string;
  ikon?: LucideIcon;
}

/**
 * Grup radio yang selalu terlihat. `chip` = tombol kecil berjejer (golongan darah, agama, …);
 * `kartu` = kartu dengan ikon + keterangan (jenis pendaftaran, jenis kelamin). Nilai kosong boleh
 * (belum dipilih). Galat ditautkan ke radiogroup lewat aria-describedby.
 */
export function PilihanRadio({
  id,
  label,
  opsi,
  value,
  onChange,
  wajib = false,
  galat,
  hint,
  varian = "chip",
  kolom,
  nada = "emerald",
  bolehKosong = false,
}: {
  id: string;
  label: string;
  opsi: readonly (string | OpsiRadio)[];
  value: string;
  onChange: (v: string) => void;
  wajib?: boolean;
  galat?: string;
  hint?: string;
  varian?: "chip" | "kartu";
  /** Kelas grid kartu (mis. "sm:grid-cols-3"). */
  kolom?: string;
  /** Nada terpilih — amber untuk pilihan "tak dikenal". */
  nada?: "emerald" | "amber";
  /** Isian opsional → tombol "Kosongkan" (radio tak bisa dibatalkan sendiri). */
  bolehKosong?: boolean;
}) {
  const idLegend = `${id}-legend`;
  const daftar = opsi.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  return (
    <fieldset id={id} className="flex min-w-0 flex-col gap-1.5">
      <legend id={idLegend} className="mb-1 text-[11px] font-medium text-slate-600">
        {label}
        {wajib && (
          <span aria-hidden="true" className="ml-0.5 text-rose-600">
            *
          </span>
        )}
      </legend>
      <RadioGroupPrimitive.Root
        value={value}
        onValueChange={onChange}
        aria-labelledby={idLegend}
        aria-required={wajib || undefined}
        aria-invalid={galat ? true : undefined}
        aria-describedby={gabung(hint && `${id}-hint`, galat && `${id}-galat`)}
        className={cn(varian === "chip" ? "flex flex-wrap gap-1.5" : cn("grid gap-2", kolom))}
      >
        {daftar.map((o) => {
          const Ikon = o.ikon;
          return (
            <RadioGroupPrimitive.Item
              key={o.value}
              value={o.value}
              className={cn(
                "group/opsi relative outline-none transition-colors focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
                varian === "chip"
                  ? "inline-flex h-8 items-center gap-1 rounded-lg bg-slate-100 px-2.5 text-xs text-slate-700 hover:bg-slate-200/70"
                  : "flex items-start gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 text-left ring-1 ring-transparent hover:bg-slate-100",
                nada === "amber"
                  ? "data-[state=checked]:bg-amber-50 data-[state=checked]:text-amber-900 data-[state=checked]:ring-1 data-[state=checked]:ring-amber-300"
                  : "data-[state=checked]:bg-emerald-50 data-[state=checked]:text-emerald-900 data-[state=checked]:ring-1 data-[state=checked]:ring-emerald-300",
                galat && "ring-1 ring-rose-200",
              )}
            >
              {varian === "chip" ? (
                <>
                  <Check aria-hidden="true" className="hidden size-3 group-data-[state=checked]/opsi:block" />
                  {o.label}
                </>
              ) : (
                <>
                  {Ikon && (
                    <span
                      aria-hidden="true"
                      className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 shadow-xs group-data-[state=checked]/opsi:text-current"
                    >
                      <Ikon className="size-3.5" />
                    </span>
                  )}
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-xs font-semibold">{o.label}</span>
                    {o.ket && <span className="text-[11px]/snug text-muted-foreground">{o.ket}</span>}
                  </span>
                  <Check aria-hidden="true" className="invisible mt-0.5 size-3.5 shrink-0 group-data-[state=checked]/opsi:visible" />
                </>
              )}
            </RadioGroupPrimitive.Item>
          );
        })}
      </RadioGroupPrimitive.Root>
      {bolehKosong && value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="w-fit rounded-sm text-[11px] text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          Kosongkan pilihan<span className="sr-only"> {label.toLowerCase()}</span>
        </button>
      )}
      {hint && (
        <p id={`${id}-hint`} className="text-[11px] text-muted-foreground">
          {hint}
        </p>
      )}
      {galat && (
        <p id={`${id}-galat`} className="text-[11px] text-rose-700">
          {galat}
        </p>
      )}
    </fieldset>
  );
}

/** Tanggal lahir diketik (DD/MM/YYYY). value/onChange = "YYYY-MM-DD" atau "". */
export function InputTanggalLahir({
  id,
  value,
  onChange,
  galat,
}: {
  id: string;
  value: string;
  /** Teks tak terbaca → "" (Lanjut lalu tertahan oleh validasi wajib, galat format tetap tampil). */
  onChange: (ymd: string) => void;
  /** Galat validasi langkah (mis. wajib diisi). */
  galat?: string;
}) {
  const [teks, setTeks] = useState(() => keTeksTanggal(value));
  const [nilaiLalu, setNilaiLalu] = useState(value);
  const [galatFormat, setGalatFormat] = useState<string | null>(null);

  // Nilai diubah dari luar (saran dari NIK, reset form) → teks mengikuti.
  if (value !== nilaiLalu) {
    setNilaiLalu(value);
    const h = uraiTanggalLahir(teks);
    if (!(h?.ok && h.ymd === value)) {
      setTeks(keTeksTanggal(value));
      setGalatFormat(null);
    }
  }

  const terapkan = () => {
    const h = uraiTanggalLahir(teks);
    if (h === null) {
      setGalatFormat(null);
      if (value) onChange("");
    } else if (!h.ok) {
      setGalatFormat(h.pesan);
      if (value) onChange("");
    } else {
      setGalatFormat(null);
      setTeks(keTeksTanggal(h.ymd));
      if (h.ymd !== value) onChange(h.ymd);
    }
  };

  const pratinjau = galatFormat ? null : uraiTanggalLahir(teks);
  const umur = pratinjau?.ok ? formatUmur(pratinjau.ymd) : null;
  const pesanGalat = galatFormat ?? galat;
  const idHint = `${id}-hint`;
  const idGalat = `${id}-galat`;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-[11px] font-medium text-slate-600">
        Tanggal lahir
        <span aria-hidden="true" className="ml-0.5 text-rose-600">
          *
        </span>
      </label>
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="next"
        value={teks}
        placeholder="hh/bb/tttt"
        maxLength={10}
        aria-invalid={pesanGalat ? true : undefined}
        aria-describedby={gabung(idHint, pesanGalat && idGalat)}
        onChange={(e) => {
          setTeks(e.target.value);
          if (galatFormat) setGalatFormat(null);
        }}
        onBlur={terapkan}
        onKeyDown={(e) => {
          // Enter = terapkan tanggal saja (bukan kirim form) — form belum menerima nilai baru.
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            terapkan();
          }
        }}
        className={cn(MEDAN_INPUT, "tabular-nums")}
      />
      <p id={idHint} className={cn("text-[11px] tabular-nums", umur ? "font-medium text-emerald-800" : "text-muted-foreground")}>
        {umur ? `Umur ${umur}` : "Format hari/bulan/tahun, mis. 12/03/1990"}
      </p>
      {pesanGalat && (
        <p id={idGalat} className="text-[11px] text-rose-700">
          {pesanGalat}
        </p>
      )}
    </div>
  );
}
