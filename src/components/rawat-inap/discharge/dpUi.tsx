"use client";

// Primitif tampilan tab Discharge Planning RI. Aksen modul = teal (data-accent di pembungkus).
// Warna status: emerald = selesai/aman · amber = perlu perhatian · red = berisiko/terlambat ·
// sky = informasi · slate = netral. Tanpa ungu/violet/indigo.

import type { CSSProperties, ReactNode } from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "@/components/shared/medical-records/pemeriksaan/fisik/fisikUi";

export { SENTUH };
export { Bagian, fmtWaktu, fmtHari } from "@/components/shared/medical-records/pemeriksaan/fisik/fisikUi";

export type Nada = "aman" | "waspada" | "bahaya" | "info" | "netral";

export const NADA_LENCANA: Record<Nada, string> = {
  aman: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  waspada: "bg-amber-50 text-amber-800 ring-amber-200",
  bahaya: "bg-red-50 text-red-800 ring-red-200",
  info: "bg-sky-50 text-sky-800 ring-sky-200",
  netral: "bg-slate-100 text-slate-700 ring-slate-200",
};
export const NADA_TITIK: Record<Nada, string> = {
  aman: "bg-emerald-500", waspada: "bg-amber-500", bahaya: "bg-red-500", info: "bg-sky-500", netral: "bg-slate-400",
};
/** Warna isi meter (hex — dipakai lewat --meter-fill). */
const NADA_ISI: Record<Nada | "aksen", string> = {
  aman: "#10b981", waspada: "#f59e0b", bahaya: "#ef4444", info: "#0ea5e9", netral: "#94a3b8", aksen: "#0d9488",
};

export function Lencana({ nada, children, titik = true, className }: { nada: Nada; children: ReactNode; titik?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 rounded-full px-2 text-[11px] font-medium whitespace-nowrap ring-1", NADA_LENCANA[nada], className)}>
      {titik && <span aria-hidden="true" className={cn("size-1.5 rounded-full", NADA_TITIK[nada])} />}
      {children}
    </span>
  );
}

/** Meter progres native `<progress>` (gaya `.ui-meter` di globals.css). Wajib berlabel. */
export function Meter({
  nilai, maks = 100, label, nada = "aksen", className,
}: { nilai: number; maks?: number; label: string; nada?: Nada | "aksen"; className?: string }) {
  return (
    <progress
      className={cn("ui-meter", className)}
      value={Math.min(nilai, maks)}
      max={maks}
      aria-label={label}
      style={{ "--meter-fill": NADA_ISI[nada] } as CSSProperties}
    />
  );
}

/** Chip pilihan banyak (toggle, `aria-pressed`) — terpilih = teal lembut. */
export function ChipPilih({ aktif, onClick, children, disabled }: { aktif: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        SENTUH,
        "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium ring-1 transition-colors outline-none",
        "focus-visible:ring-2 focus-visible:ring-teal-500/60 disabled:opacity-50",
        aktif ? "bg-teal-50 text-teal-900 ring-teal-300" : "bg-white text-slate-600 ring-slate-200 hover:text-slate-900 hover:ring-slate-300",
      )}
    >
      {children}
    </button>
  );
}

export interface OpsiSatu { value: string; label: ReactNode; nada?: Nada }

/**
 * Pilihan tunggal yang selalu terlihat (shadcn/Radix RadioGroup: satu tab-stop, panah berpindah).
 * Tiap opsi bergaya tombol kecil; `nada` opsi mewarnai keadaan terpilih (mis. Ya = waspada).
 * Nilai "" = belum dipilih; klik opsi aktif tidak membatalkan (pakai tombol terpisah bila perlu).
 */
export function PilihSatu({
  labelId, label, value, onChange, opsi, disabled, className,
}: {
  /** id elemen label yang terlihat (aria-labelledby) — atau isi `label` untuk label tersembunyi. */
  labelId?: string;
  label?: string;
  value: string;
  onChange: (v: string) => void;
  opsi: readonly OpsiSatu[];
  disabled?: boolean;
  className?: string;
}) {
  return (
    <RadioGroupPrimitive.Root
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      aria-labelledby={labelId}
      aria-label={labelId ? undefined : label}
      className={cn("inline-flex flex-wrap items-center gap-1", className)}
    >
      {opsi.map((o) => {
        const aktif = o.value === value;
        const nada = o.nada ?? "netral";
        return (
          <RadioGroupPrimitive.Item
            key={o.value}
            value={o.value}
            className={cn(
              SENTUH,
              "inline-flex h-6 items-center gap-1 rounded-md px-2 text-xs font-medium whitespace-nowrap ring-1 transition-colors outline-none",
              "focus-visible:ring-2 focus-visible:ring-teal-500/60 disabled:opacity-50",
              aktif
                ? o.nada ? NADA_LENCANA[nada] : "bg-teal-50 text-teal-900 ring-teal-300"
                : "bg-white text-slate-600 ring-slate-200 hover:text-slate-900 hover:ring-slate-300",
            )}
          >
            {aktif && <span aria-hidden="true" className={cn("size-1.5 rounded-full", o.nada ? NADA_TITIK[nada] : "bg-teal-500")} />}
            {o.label}
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroupPrimitive.Root>
  );
}

/** Ubin ringkasan (ikon + label + nilai + keterangan); jadi tombol bila diberi onClick. */
export function Ubin({
  ikon: Ikon, label, nilai, ket, nada = "netral", onClick, children,
}: { ikon: IconComponent; label: string; nilai: ReactNode; ket?: ReactNode; nada?: Nada; onClick?: () => void; children?: ReactNode }) {
  const isi = (
    <>
      <span className="flex items-center gap-1.5 text-xs text-slate-500">
        <span aria-hidden="true" className={cn("flex size-5 items-center justify-center rounded-md ring-1", NADA_LENCANA[nada])}>
          <Ikon className="size-3" />
        </span>
        {label}
      </span>
      <span className="mt-1.5 block truncate text-sm font-semibold text-slate-900 tabular-nums">{nilai}</span>
      {ket && <span className="mt-0.5 block truncate text-[11px] text-slate-500">{ket}</span>}
      {children}
    </>
  );
  const kelas = "min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left shadow-xs";
  if (!onClick) return <div className={kelas}>{isi}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(kelas, "transition-colors outline-none hover:border-slate-300 hover:bg-slate-50/60 focus-visible:ring-2 focus-visible:ring-teal-500/60")}
    >
      {isi}
    </button>
  );
}

/** Label isian kecil (di atas kontrol). */
export function LabelIsian({ id, htmlFor, children, wajib }: { id?: string; htmlFor?: string; children: ReactNode; wajib?: boolean }) {
  const Tag = htmlFor ? "label" : "span";
  return (
    <Tag id={id} {...(htmlFor ? { htmlFor } : {})} className="text-xs font-medium text-slate-700">
      {children}{wajib && <span className="text-red-600" aria-hidden="true"> *</span>}
    </Tag>
  );
}

/** Kelas isian teks — selaras form shadcn Input/Textarea (font 16 px di ponsel). */
export const KELAS_INPUT =
  "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-base text-slate-800 shadow-xs outline-none transition-colors placeholder:text-slate-400 focus-visible:border-teal-400 focus-visible:ring-2 focus-visible:ring-teal-500/30 md:text-sm disabled:bg-slate-50";

export const FMT_TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
/** Kunci hari "YYYY-MM-DD" → tanggal tampil (tanpa geser zona: dibangun dari komponen lokal). */
export function fmtKunciHari(kunci: string): string {
  const [y, m, d] = kunci.split("-").map(Number);
  if (!y || !m || !d) return kunci;
  return FMT_TANGGAL.format(new Date(y, m - 1, d));
}
