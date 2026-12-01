"use client";

// Primitif UI bersama tab Data Kecelakaan (KLL · Kecelakaan Kerja · Lainnya):
// • Bagian — kartu seksi (judul h3 + ikon bernada + aksi kanan).
// • Catatan — kotak keterangan bernada (info/perhatian/masalah), ikon + teks (bukan warna saja).
// • InputDiketik — tanggal & jam DIKETIK (papan angka), dibaca saat keluar isian/Enter + tombol
//   pintasan ("Hari ini", "Sekarang") — pengganti date/time picker bawaan.
// • PilihanStatus — status satu pilihan (shadcn RadioGroup bergaya tombol xs) dengan titik bernada.
// • LangkahStatus — status berurutan (koordinasi Jasa Raharja) sebagai langkah.
// • DaftarKendaraan — kendaraan terlibat (KLL & KK dinas/PP) — jenis & peran = pilihan terlihat.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Car, Check, Info, Plus, Trash2, type LucideIcon } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { MEDAN_INPUT, PilihanRadio, SENTUH, SENTUH_IKON } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";
import {
  JENIS_KENDARAAN, MAKS, PERAN_KENDARAAN,
  type KendaraanItem, type OpsiStatus, type PeranKendaraan,
} from "./kecelakaanTypes";
import type { HasilUrai } from "./kecelakaanWaktu";

const gabung = (...ids: (string | false | null | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

// ─── Bagian ───────────────────────────────────────────────────

export type Nada = "slate" | "emerald" | "amber" | "sky" | "rose";

const IKON_NADA: Record<Nada, string> = {
  slate: "bg-slate-100 text-slate-600",
  emerald: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  sky: "bg-sky-50 text-sky-700",
  rose: "bg-rose-50 text-rose-700",
};

export function Bagian({
  id, ikon: Ikon, judul, ket, nada = "slate", aksi, children, className,
}: {
  id: string;
  ikon: LucideIcon;
  judul: string;
  ket?: ReactNode;
  nada?: Nada;
  aksi?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn(KARTU, "gap-3 rounded-xl p-4 shadow-xs", className)}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-3.5", IKON_NADA[nada])}>
          <Ikon />
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={id} className="text-sm font-semibold text-slate-900">{judul}</h3>
          {ket && <p className="text-xs text-muted-foreground">{ket}</p>}
        </div>
        {aksi}
      </div>
      {children}
    </Card>
  );
}

// ─── Catatan ──────────────────────────────────────────────────

const CATATAN_NADA: Record<Nada, string> = {
  slate: "bg-slate-50 text-slate-700 ring-slate-200",
  emerald: "bg-emerald-50 text-emerald-900 ring-emerald-200",
  amber: "bg-amber-50 text-amber-900 ring-amber-200",
  sky: "bg-sky-50 text-sky-900 ring-sky-200",
  rose: "bg-rose-50 text-rose-900 ring-rose-200",
};

export function Catatan({
  nada = "slate", ikon: Ikon = Info, judul, children, aksi, className, peran,
}: {
  nada?: Nada;
  ikon?: LucideIcon;
  judul?: ReactNode;
  children?: ReactNode;
  aksi?: ReactNode;
  className?: string;
  /** "status" bila isi berubah sendiri & perlu diumumkan (mis. hitung mundur). */
  peran?: "status" | "alert";
}) {
  return (
    <div role={peran} className={cn("flex items-start gap-2 rounded-lg px-3 py-2 text-xs ring-1 ring-inset", CATATAN_NADA[nada], className)}>
      <Ikon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <div className="min-w-0 flex-1 leading-relaxed">
        {judul && <p className="font-semibold">{judul}</p>}
        {children}
      </div>
      {aksi}
    </div>
  );
}

// ─── InputDiketik (tanggal / jam) ─────────────────────────────

export interface Pintasan {
  label: string;
  nilai: () => string;
}

/**
 * Isian teks yang DIURAIKAN saat keluar isian / Enter (bukan per ketikan): nilai sah → onChange,
 * tak sah → pesan galat + nilai dikosongkan. Pintasan mengisi nilai langsung.
 */
export function InputDiketik({
  id, label, value, onChange, urai, keTeks, placeholder, contoh, pratinjau, pintasan = [], lebar = "sm:w-36", wajib = false, galatLuar,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  urai: (teks: string) => HasilUrai | null;
  keTeks: (v: string) => string;
  placeholder: string;
  /** Petunjuk format tetap (bukan hanya placeholder). */
  contoh: string;
  /** Pratinjau nilai sah (mis. "12 Maret 2026"). */
  pratinjau?: (v: string) => string;
  pintasan?: Pintasan[];
  lebar?: string;
  /** Tanda wajib (bintang) di label. */
  wajib?: boolean;
  /** Galat validasi dari induk (mis. "Isi tanggal rujukan.") — ditautkan ke isian. */
  galatLuar?: string;
}) {
  const [teks, setTeks] = useState(() => keTeks(value));
  const [lalu, setLalu] = useState(value);
  const [galat, setGalat] = useState<string | null>(null);

  // Nilai diubah dari luar (pintasan, muat data, batal perubahan) → teks mengikuti.
  if (value !== lalu) {
    setLalu(value);
    const h = urai(teks);
    if (!(h?.ok && h.nilai === value)) {
      setTeks(keTeks(value));
      setGalat(null);
    }
  }

  const terapkan = () => {
    const h = urai(teks);
    if (h === null) {
      setGalat(null);
      if (value) onChange("");
    } else if (!h.ok) {
      setGalat(h.pesan);
      if (value) onChange("");
    } else {
      setGalat(null);
      setTeks(keTeks(h.nilai));
      if (h.nilai !== value) onChange(h.nilai);
    }
  };

  const idHint = `${id}-hint`;
  const idGalat = `${id}-galat`;
  const sah = value && pratinjau ? pratinjau(value) : null;
  // Galat urai (format salah) didahulukan; galat induk (mis. wajib) tampil bila format sudah benar.
  const pesan = galat ?? galatLuar ?? null;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-[11px] font-medium text-slate-600">
        {label}
        {wajib && <span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>}
      </label>
      <div className="flex flex-wrap items-center gap-1.5">
        <Input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="next"
          value={teks}
          placeholder={placeholder}
          maxLength={10}
          aria-invalid={pesan ? true : undefined}
          aria-required={wajib || undefined}
          aria-describedby={gabung(idHint, pesan && idGalat)}
          onChange={(e) => {
            setTeks(e.target.value);
            if (galat) setGalat(null);
          }}
          onBlur={terapkan}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              terapkan();
            }
          }}
          className={cn(MEDAN_INPUT, "w-full tabular-nums", lebar)}
        />
        {pintasan.map((p) => (
          <Button
            key={p.label}
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => onChange(p.nilai())}
            className={cn(SENTUH, "text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900")}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <p id={idHint} className={cn("text-[11px] tabular-nums", sah ? "font-medium text-emerald-800" : "text-muted-foreground")}>
        {sah ?? contoh}
      </p>
      {pesan && (
        <p id={idGalat} className="text-[11px] text-rose-700">{pesan}</p>
      )}
    </div>
  );
}

// ─── PilihanStatus ────────────────────────────────────────────

const STATUS_TERPILIH: Record<string, string> = {
  slate: "data-[state=checked]:bg-slate-200/70 data-[state=checked]:text-slate-900 data-[state=checked]:ring-slate-300",
  amber: "data-[state=checked]:bg-amber-50 data-[state=checked]:text-amber-900 data-[state=checked]:ring-amber-300",
  emerald: "data-[state=checked]:bg-emerald-50 data-[state=checked]:text-emerald-900 data-[state=checked]:ring-emerald-300",
  rose: "data-[state=checked]:bg-rose-50 data-[state=checked]:text-rose-900 data-[state=checked]:ring-rose-300",
};
const TITIK_TERPILIH: Record<string, string> = {
  slate: "group-data-[state=checked]/st:bg-slate-500",
  amber: "group-data-[state=checked]/st:bg-amber-500",
  emerald: "group-data-[state=checked]/st:bg-emerald-500",
  rose: "group-data-[state=checked]/st:bg-rose-500",
};

export function PilihanStatus<T extends string>({
  id, label, opsi, value, onChange, hint,
}: {
  id: string;
  label: string;
  opsi: readonly OpsiStatus<T>[];
  value: T;
  onChange: (v: T) => void;
  hint?: ReactNode;
}) {
  const idLegend = `${id}-legend`;
  return (
    <fieldset id={id} className="flex min-w-0 flex-col gap-1.5">
      <legend id={idLegend} className="mb-1 text-[11px] font-medium text-slate-600">{label}</legend>
      <RadioGroup
        value={value}
        onValueChange={(v) => onChange(v as T)}
        aria-labelledby={idLegend}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="flex flex-wrap gap-1.5 pointer-coarse:gap-x-2 pointer-coarse:gap-y-4"
      >
        {opsi.map((o) => (
          <RadioGroupPrimitive.Item
            key={o.value}
            value={o.value}
            className={cn(
              buttonVariants({ variant: "secondary", size: "xs" }),
              "group/st relative h-7 gap-1.5 bg-slate-100 px-2.5 font-normal text-slate-700 hover:bg-slate-200/70",
              "data-[state=checked]:font-medium data-[state=checked]:ring-1",
              "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
              "pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2",
              STATUS_TERPILIH[o.tone] ?? STATUS_TERPILIH.slate,
            )}
          >
            <span aria-hidden="true" className={cn("size-1.5 rounded-full bg-slate-300", TITIK_TERPILIH[o.tone] ?? TITIK_TERPILIH.slate)} />
            {o.label}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroup>
      {hint && <p id={`${id}-hint`} className="text-[11px] text-muted-foreground">{hint}</p>}
    </fieldset>
  );
}

// ─── LangkahStatus (status berurutan) ─────────────────────────

export function LangkahStatus<T extends string>({
  id, label, opsi, value, onChange,
}: {
  id: string;
  label: string;
  opsi: readonly OpsiStatus<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  const idx = Math.max(0, opsi.findIndex((o) => o.value === value));
  const idLegend = `${id}-legend`;
  return (
    <fieldset id={id} className="flex min-w-0 flex-col gap-2">
      <legend id={idLegend} className="mb-1 text-[11px] font-medium text-slate-600">{label}</legend>
      <RadioGroup
        value={value}
        onValueChange={(v) => onChange(v as T)}
        aria-labelledby={idLegend}
        className="grid gap-0"
        style={{ gridTemplateColumns: `repeat(${opsi.length}, minmax(0, 1fr))` }}
      >
        {opsi.map((o, i) => {
          const lewat = i < idx;
          const kini = i === idx;
          return (
            <div key={o.value} className="relative flex justify-center">
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={cn("absolute top-3.5 right-1/2 h-0.5 w-full -translate-y-1/2", i <= idx ? "bg-emerald-500" : "bg-slate-200")}
                />
              )}
              <RadioGroupPrimitive.Item
                value={o.value}
                className="group/lk relative z-10 flex flex-col items-center gap-1.5 rounded-md px-1 pb-0.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-7 place-items-center rounded-full text-[11px] font-semibold tabular-nums ring-2 transition-colors",
                    kini
                      ? "bg-emerald-600 text-white ring-emerald-200"
                      : lewat
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                        : "bg-white text-slate-500 ring-slate-300 group-hover/lk:ring-emerald-300",
                  )}
                >
                  {lewat ? <Check className="size-3.5" /> : i + 1}
                </span>
                <span className={cn("text-[11px] leading-tight", kini ? "font-semibold text-emerald-900" : "text-slate-600")}>
                  {o.label}
                </span>
              </RadioGroupPrimitive.Item>
            </div>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}

// ─── DaftarKendaraan ──────────────────────────────────────────

const PERAN_NADA: Record<PeranKendaraan, "rose" | "amber" | "slate"> = {
  Korban: "rose",
  Pelaku: "amber",
  Keterlibatan: "slate",
};

export function DaftarKendaraan({
  items, onChange, kosongJudul, kosongKet,
}: {
  items: KendaraanItem[];
  onChange: (next: KendaraanItem[]) => void;
  kosongJudul: string;
  kosongKet: string;
}) {
  const id = useId();
  const tambahRef = useRef<HTMLButtonElement>(null);
  const kartuRef = useRef(new Map<number, HTMLDivElement>());
  const fokusBaru = useRef<number | null>(null);
  const penuh = items.length >= MAKS.kendaraan;

  // Sesudah tambah → fokus ke pilihan jenis kartu baru; sesudah hapus → ke tombol Tambah.
  useEffect(() => {
    const i = fokusBaru.current;
    if (i === null) return;
    fokusBaru.current = null;
    if (i < 0) tambahRef.current?.focus();
    else kartuRef.current.get(i)?.querySelector<HTMLElement>("[role=radio]")?.focus();
  }, [items.length]);

  const tambah = () => {
    if (penuh) return;
    fokusBaru.current = items.length;
    onChange([...items, { jenis: "", noPol: "", peran: "Korban" }]);
  };
  const ubah = (i: number, patch: Partial<KendaraanItem>) =>
    onChange(items.map((k, idx) => (idx === i ? { ...k, ...patch } : k)));
  const hapus = (i: number) => {
    fokusBaru.current = -1;
    onChange(items.filter((_, idx) => idx !== i));
  };

  return (
    <div className="flex flex-col gap-2">
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-slate-300 px-4 py-5 text-center">
          <Car aria-hidden="true" className="size-5 text-slate-400" />
          <p className="text-xs font-medium text-slate-700">{kosongJudul}</p>
          <p className="text-[11px] text-muted-foreground">{kosongKet}</p>
        </div>
      ) : (
        <ol className="flex flex-col gap-2">
          {items.map((k, i) => (
            <li key={i}>
              <div
                ref={(el) => {
                  if (el) kartuRef.current.set(i, el);
                  else kartuRef.current.delete(i);
                }}
                className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset"
              >
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="grid size-5 place-items-center rounded-md bg-white text-[11px] font-semibold text-slate-600 tabular-nums ring-1 ring-slate-200">
                    {i + 1}
                  </span>
                  <p className="text-xs font-semibold text-slate-800">
                    Kendaraan {i + 1}
                    {k.noPol && <span className="ml-1.5 font-normal tabular-nums text-slate-500">{k.noPol}</span>}
                  </p>
                  <BadgeNada tone={PERAN_NADA[k.peran]} className="ml-1">{k.peran}</BadgeNada>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => hapus(i)}
                    aria-label={`Hapus kendaraan ${i + 1}`}
                    className={cn(SENTUH_IKON, "ml-auto text-slate-500 hover:bg-rose-50 hover:text-rose-700")}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
                <PilihanRadio
                  id={`${id}-k${i}-jenis`}
                  label="Jenis kendaraan"
                  opsi={JENIS_KENDARAAN}
                  value={k.jenis}
                  onChange={(v) => ubah(i, { jenis: v })}
                  bolehKosong
                />
                <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
                  <div className="flex min-w-0 flex-col gap-1">
                    <label htmlFor={`${id}-k${i}-nopol`} className="text-[11px] font-medium text-slate-600">No. polisi</label>
                    <Input
                      id={`${id}-k${i}-nopol`}
                      value={k.noPol}
                      onChange={(e) => ubah(i, { noPol: e.target.value.toUpperCase() })}
                      placeholder="B 1234 ABC"
                      maxLength={MAKS.noPol}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      className={cn(MEDAN_INPUT, "font-semibold tracking-wider uppercase tabular-nums placeholder:font-normal placeholder:tracking-normal")}
                    />
                  </div>
                  <PilihanRadio
                    id={`${id}-k${i}-peran`}
                    label="Peran"
                    opsi={PERAN_KENDARAAN}
                    value={k.peran}
                    onChange={(v) => ubah(i, { peran: v as PeranKendaraan })}
                  />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button ref={tambahRef} type="button" variant="outline" size="xs" onClick={tambah} disabled={penuh} className={SENTUH}>
          <Plus aria-hidden="true" />
          Tambah kendaraan
        </Button>
        {penuh && <span className="text-[11px] text-muted-foreground">Maksimal {MAKS.kendaraan} kendaraan.</span>}
      </div>
    </div>
  );
}
