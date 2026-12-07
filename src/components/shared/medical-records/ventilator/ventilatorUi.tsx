// Konstanta, helper, dan primitif tampilan tab Ventilator (IGD · Rawat Inap).

import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/ui/utils";
import type { CaraSelesai, JalanNapas, JenisVentilasi, VentilasiDTO } from "@/lib/api/ventilasi/ventilasi";
import { ringkasVentilasi, type RingkasVentilasi } from "@/lib/services/ventilasi";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const JENIS_INFO: Record<JenisVentilasi, { label: string; ket: string }> = {
  Invasif: { label: "Ventilasi mekanik invasif", ket: "Lewat ETT / trakeostomi — dihitung jam ventilator klaim (96.71/96.72)" },
  NonInvasif: { label: "Non-invasif (NIV)", ket: "CPAP / BiPAP lewat masker — dicatat, tidak dihitung jam ventilator klaim" },
};

export const JALAN_NAPAS_LABEL: Record<JalanNapas, string> = {
  ETT: "ETT (intubasi)",
  Trakeostomi: "Trakeostomi",
  Masker: "Masker",
  Nasal: "Nasal",
};

export const CARA_SELESAI_LABEL: Record<CaraSelesai, string> = {
  Weaning: "Weaning berhasil",
  Ekstubasi_Tak_Terencana: "Ekstubasi tak terencana",
  Meninggal: "Meninggal",
  Pindah_Rujuk: "Pindah / dirujuk",
  Lainnya: "Lainnya",
};

/** Area sentuh 44px di layar sentuh untuk tombol xs (24px). */
export const SENTUH = "relative pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:-inset-y-2.5";

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Jam perangkat sekarang → nilai DateTimePicker "YYYY-MM-DDTHH:mm". */
export function sekarangInput(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** Instan ISO → "23 Nov 2026, 14.05" menurut zona perangkat. */
export function fmtWaktu(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

type DurationFormatCtor = new (locale: string, opts: { style: "short" | "long" | "narrow" }) => {
  format: (d: Record<string, number>) => string;
};

/** Menit → "2 hari 3 jam 5 mnt" (Intl.DurationFormat bila ada, cadangan manual). */
export function fmtDurasi(menit: number): string {
  const m = Math.max(0, Math.floor(menit));
  const hari = Math.floor(m / 1440);
  const jam = Math.floor((m % 1440) / 60);
  const mnt = m % 60;
  const DF = (Intl as unknown as { DurationFormat?: DurationFormatCtor }).DurationFormat;
  const bagian = { ...(hari ? { days: hari } : {}), ...(jam ? { hours: jam } : {}), ...(mnt || (!hari && !jam) ? { minutes: mnt } : {}) };
  if (DF) return new DF("id-ID", { style: "short" }).format(bagian);
  return [hari ? `${hari} hari` : "", jam ? `${jam} jam` : "", mnt || (!hari && !jam) ? `${mnt} mnt` : ""].filter(Boolean).join(" ");
}

/** Menit antara mulai dan selesai (berjalan → `kini`). */
export const menitEpisode = (v: VentilasiDTO, kini: Date) =>
  Math.max(0, Math.floor(((v.selesaiAt ? new Date(v.selesaiAt) : kini).getTime() - new Date(v.mulaiAt).getTime()) / 60_000));

/** Ringkasan jam invasif kunjungan ini (aturan sama dengan E-Klaim, tanpa batas episode klaim). */
export function ringkasKunjungan(items: VentilasiDTO[], kini: Date, selesaiKunjungan: string | null): RingkasVentilasi {
  return ringkasVentilasi(
    items.map((v) => ({ jenis: v.jenis, mulai: new Date(v.mulaiAt), selesai: v.selesaiAt ? new Date(v.selesaiAt) : null })),
    { masuk: new Date(0), pulang: selesaiKunjungan ? new Date(selesaiKunjungan) : null },
    kini,
  );
}

export const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/** Bilah menuju ambang 96 jam (native <progress>, gaya kustom penuh). */
export function BilahAmbang({ jam, label }: { jam: number; label: string }) {
  const lewat = jam >= 96;
  return (
    <progress
      max={96}
      value={Math.min(jam, 96)}
      aria-label={label}
      className={cn(
        "block h-2 w-full appearance-none overflow-clip rounded-full border-0 bg-slate-200",
        "[&::-webkit-progress-bar]:bg-transparent",
        lewat ? "[&::-webkit-progress-value]:bg-amber-500 [&::-moz-progress-bar]:bg-amber-500" : "[&::-webkit-progress-value]:bg-sky-600 [&::-moz-progress-bar]:bg-sky-600",
        "[&::-webkit-progress-value]:transition-[inline-size] [&::-webkit-progress-value]:duration-300",
      )}
    />
  );
}

/** Pilihan radio berbentuk tombol kecil (chip) — Radix Item. */
export function Chip({ value, children, disabled }: { value: string; children: ReactNode; disabled?: boolean }) {
  return (
    <RadioGroupPrimitive.Item
      value={value}
      disabled={disabled}
      className={cn(
        SENTUH,
        "inline-flex h-7 items-center rounded-md bg-white px-2.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200 ring-inset transition-colors",
        "hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-50",
        "data-[state=checked]:bg-sky-50 data-[state=checked]:text-sky-900 data-[state=checked]:ring-2 data-[state=checked]:ring-sky-600",
      )}
    >
      {children}
    </RadioGroupPrimitive.Item>
  );
}
