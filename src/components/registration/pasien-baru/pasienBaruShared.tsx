"use client";

// Potongan form Pendaftaran Pasien Baru (dipakai keempat langkah):
// • Medan — label di atas kontrol + petunjuk tetap + galat; aria-invalid/aria-describedby hanya
//   selama galat tampil (validasi saat Lanjut/Simpan, galat hilang begitu isian diubah).
// • PilihanRadio — pilihan ≤ ~10 opsi yang SELALU terlihat (tombol kecil chip / ikon), shadcn
//   RadioGroup: satu tab-stop, panah untuk berpindah — pengganti dropdown bawaan.
// • InputTanggalLahir — tanggal lahir DIKETIK (DD/MM/YYYY, papan angka) — bukan date picker; dibaca
//   saat keluar isian / Enter, pratinjau tanggal + umur selama mengetik.
// Komponen shadcn: Input · Button (buttonVariants) · RadioGroup.

import { useState, type ReactNode } from "react";
import { Check, type LucideIcon } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/ui/utils";
import { formatUmur, keTeksTanggal, uraiTanggalLahir, type AlergiItem, type FormState, type Medan as NamaMedan } from "./pasienBaruTypes";

export type Ch = (field: NamaMedan, value: string | string[] | AlergiItem[]) => void;

/**
 * Tombol kecil (xs, 24 px) di layar sentuh: area sentuh diperluas ke ≥ 44 px tinggi lewat
 * pseudo-elemen — tampilan tetap kecil. Pakai pada tombol yang tidak bertumpuk rapat.
 * Berisi `relative`: pada tombol ber-`absolute`/`fixed`, taruh SENTUH PALING DEPAN di `cn()` —
 * tailwind-merge memenangkan kelas posisi terakhir, jadi SENTUH di belakang menimpa `absolute`.
 */
export const SENTUH = "relative pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:-inset-y-2.5";
/** Sama untuk tombol ikon (24×24) → 44×44. */
export const SENTUH_IKON = "relative pointer-coarse:before:absolute pointer-coarse:before:-inset-2.5";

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
      {/* `hint` = ReactNode (bisa 0/0n) → pakai ternary, bukan `&&`, agar hanya string/undefined masuk gabung(). */}
      {children(gabung(hint ? idHint : undefined, galat ? idGalat : undefined), galat ? true : undefined)}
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
 * Grup radio yang selalu terlihat (shadcn RadioGroup) — tiap opsi bergaya tombol kecil
 * (`buttonVariants` xs, tinggi 28 px). `chip` = teks saja (golongan darah, agama, …);
 * `ikon` = ikon + label + keterangan singkat (jenis pendaftaran, jenis kelamin). Nilai kosong boleh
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
  varian?: "chip" | "ikon";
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
      <RadioGroup
        value={value}
        onValueChange={onChange}
        aria-labelledby={idLegend}
        aria-required={wajib || undefined}
        aria-invalid={galat ? true : undefined}
        aria-describedby={gabung(hint && `${id}-hint`, galat && `${id}-galat`)}
        // Di layar sentuh area sentuh tiap opsi diperluas → jarak antarbaris ikut dilebarkan agar tak bertumpuk.
        className="flex flex-wrap gap-1.5 pointer-coarse:gap-x-2 pointer-coarse:gap-y-4"
      >
        {daftar.map((o) => {
          const Ikon = o.ikon;
          return (
            <RadioGroupPrimitive.Item
              key={o.value}
              value={o.value}
              className={cn(
                buttonVariants({ variant: "secondary", size: "xs" }),
                // has-[>svg]: ikon Check selalu ada (tersembunyi) → jangan biarkan padding xs-ber-ikon menyempit.
                "group/opsi relative h-7 bg-slate-100 px-2.5 font-normal text-slate-700 hover:bg-slate-200/70 has-[>svg]:px-2.5",
                "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
                "pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2",
                varian === "ikon" && "h-auto min-h-7 py-1 text-left whitespace-normal",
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
                  {Ikon && <Ikon aria-hidden="true" className="size-3.5 text-slate-500 group-data-[state=checked]/opsi:text-current" />}
                  <span className="font-medium">{o.label}</span>
                  {o.ket && <span className="text-[11px] text-muted-foreground group-data-[state=checked]/opsi:text-current/80">· {o.ket}</span>}
                  <Check aria-hidden="true" className="hidden size-3 group-data-[state=checked]/opsi:block" />
                </>
              )}
            </RadioGroupPrimitive.Item>
          );
        })}
      </RadioGroup>
      {bolehKosong && value && (
        <Button
          type="button"
          variant="link"
          size="xs"
          onClick={() => onChange("")}
          className="h-6 w-fit px-0 text-[11px] font-normal text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          Kosongkan pilihan<span className="sr-only"> {label.toLowerCase()}</span>
        </Button>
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
