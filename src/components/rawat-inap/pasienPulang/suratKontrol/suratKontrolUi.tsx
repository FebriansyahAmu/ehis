"use client";

// Primitif tampilan sub-tab Surat Kontrol (Pasien Pulang RI). Aksen emerald (data-accent di
// pembungkus). Warna status: emerald = selesai · amber = perlu tindakan · red = ditolak/galat ·
// sky = informasi · slate = terkunci. Tanpa ungu/violet/indigo.

import type { ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { ApiError } from "@/lib/api/client";

export { Lencana, type Nada } from "@/components/rawat-inap/tabs/giziNutrisi/giziUi";
export { Isian, ariaGalat, RingkasanGalat } from "@/components/rawat-inap/tabs/giziNutrisi/DialogIsian";

const HARI_PANJANG: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", year: "numeric" };

/** "YYYY-MM-DD" → "Senin, 20 Januari 2027" (tanggal kalender, tanpa geser zona). */
export function fmtTgl(ymd: string | null | undefined, opts: Intl.DateTimeFormatOptions = HARI_PANJANG): string {
  if (!ymd) return "—";
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", opts);
}

export const fmtTglPendek = (ymd: string | null | undefined) =>
  fmtTgl(ymd, { day: "numeric", month: "short", year: "numeric" });

/** ISO instan → waktu lokal browser "20 Jan 2027, 09.15". */
export function fmtWaktu(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Hari dalam minggu (0 = Minggu) dari "YYYY-MM-DD". */
export function hariMinggu(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function pesanGalat(e: unknown, cadangan = "Permintaan gagal"): string {
  if (e instanceof ApiError) return e.message || cadangan;
  if (e instanceof Error) return e.message || cadangan;
  return cadangan;
}

export type StatusLangkah = "selesai" | "aktif" | "terkunci" | "lewati";

/**
 * Kartu satu langkah alur kepulangan. Nomor langkah = penanda urutan; status menentukan warna
 * penanda (✓ selesai · nomor beraksen aktif · gembok terkunci). `aksi` = tombol kecil di kepala.
 */
export function KartuLangkah({
  no, judul, ket, status, lencana, aksi, children, id,
}: {
  no: number;
  judul: string;
  ket?: ReactNode;
  status: StatusLangkah;
  lencana?: ReactNode;
  aksi?: ReactNode;
  children?: ReactNode;
  id?: string;
}) {
  const penanda = {
    selesai: "bg-emerald-600 text-white ring-emerald-600",
    aktif: "bg-white text-emerald-700 ring-emerald-500",
    terkunci: "bg-slate-100 text-slate-400 ring-slate-200",
    lewati: "bg-slate-100 text-slate-500 ring-slate-200",
  }[status];
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-judul` : undefined}
      className={cn(
        "@container rounded-xl border bg-white shadow-xs transition-colors",
        status === "aktif" ? "border-emerald-300 ring-1 ring-emerald-100" : "border-slate-200",
      )}
    >
      <header className="flex flex-wrap items-start gap-3 px-4 py-3">
        <span aria-hidden="true" className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ring-2", penanda)}>
          {status === "selesai" ? <Check className="size-3.5" /> : status === "terkunci" ? <Lock className="size-3" /> : no}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={id ? `${id}-judul` : undefined} className="text-sm font-semibold text-slate-800">
              <span className="sr-only">Langkah {no}: </span>{judul}
            </h3>
            {lencana}
          </div>
          {ket && <p className="mt-0.5 text-xs text-slate-500">{ket}</p>}
        </div>
        {aksi && <div className="flex shrink-0 flex-wrap items-center gap-1.5">{aksi}</div>}
      </header>
      {children && <div className="border-t border-slate-100 px-4 py-3">{children}</div>}
    </section>
  );
}

/** Baris label : nilai (daftar definisi) — rapi di wadah sempit maupun lebar. */
export function BarisData({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid grid-cols-[8.5rem_1fr] gap-x-3 py-1 text-xs", className)}>
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 font-medium text-slate-800 tabular-nums">{children}</dd>
    </div>
  );
}
