"use client";

// Primitif tampilan tab Pemeriksaan Fisik (shared IGD/RI/RJ). Aksen = sky (data-accent di pembungkus);
// emerald/amber/red hanya untuk status klinis (normal / perhatian / abnormal), bukan dekorasi.

import type { ReactNode } from "react";
import { cn } from "@/lib/ui/utils";

/** Perluas area sentuh tombol kecil ke ±44 px di layar sentuh tanpa mengubah tata letak. */
export const SENTUH = "relative pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2.5";

export const UNIT_LABEL: Record<string, string> = { IGD: "IGD", RawatInap: "Rawat inap", RawatJalan: "Rawat jalan" };
export const UNIT_TITIK: Record<string, string> = { IGD: "bg-red-500", RawatInap: "bg-emerald-500", RawatJalan: "bg-sky-500" };

export interface OpsiSegmen<T extends string> { value: T; label: ReactNode; dot?: string }

/** Grup tombol pilihan tunggal — `role="group"` + `aria-pressed` per tombol. */
export function Segmen<T extends string>({
  label, value, onChange, opsi, className, idPertama,
}: {
  label: string;
  value: T | null;
  onChange: (v: T) => void;
  opsi: OpsiSegmen<T>[];
  className?: string;
  /** id tombol pertama — target fokus saat validasi gagal. */
  idPertama?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex flex-wrap items-center gap-0.5 rounded-lg bg-slate-100 p-0.5", className)}>
      {opsi.map((o, i) => {
        const aktif = o.value === value;
        return (
          <button
            key={o.value}
            id={i === 0 ? idPertama : undefined}
            type="button"
            aria-pressed={aktif}
            onClick={() => onChange(o.value)}
            className={cn(
              SENTUH,
              "inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors outline-none",
              "focus-visible:ring-2 focus-visible:ring-sky-500/60",
              aktif ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900",
            )}
          >
            {o.dot && <span aria-hidden="true" className={cn("size-1.5 rounded-full", o.dot)} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Chip temuan (toggle) — `aria-pressed`, terpilih = merah lembut (temuan abnormal). */
export function ChipTemuan({ aktif, onClick, children }: { aktif: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      onClick={onClick}
      className={cn(
        SENTUH,
        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium ring-1 transition-colors outline-none",
        "focus-visible:ring-2 focus-visible:ring-sky-500/60",
        aktif ? "bg-red-50 text-red-800 ring-red-300" : "bg-white text-slate-600 ring-slate-200 hover:text-slate-900 hover:ring-slate-300",
      )}
    >
      {children}
    </button>
  );
}

/** Kartu bagian form: judul + keterangan + aksi kanan. */
export function Bagian({
  judul, ket, aksi, children, className, id,
}: { judul: string; ket?: ReactNode; aksi?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} aria-label={judul} className={cn("rounded-xl border border-slate-200 bg-white shadow-xs", className)}>
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-800">{judul}</h3>
          {ket && <p className="text-xs text-slate-500">{ket}</p>}
        </div>
        {aksi}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** Lencana status sistem. */
export function LencanaSistem({ status }: { status: "normal" | "abnormal" | null }) {
  if (!status) return <span className="text-[11px] text-slate-400">Tidak diperiksa</span>;
  return (
    <span className={cn(
      "inline-flex h-5 items-center gap-1 rounded-full px-2 text-[11px] font-medium ring-1",
      status === "normal" ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-red-50 text-red-800 ring-red-200",
    )}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", status === "normal" ? "bg-emerald-500" : "bg-red-500")} />
      {status === "normal" ? "Normal" : "Abnormal"}
    </span>
  );
}

const FMT_WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const FMT_HARI = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const FMT_JAM = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });
export const fmtWaktu = (iso: string) => FMT_WAKTU.format(new Date(iso));
export const fmtHari = (iso: string) => FMT_HARI.format(new Date(iso));
export const fmtJam = (iso: string) => FMT_JAM.format(new Date(iso));
/** Kunci hari lokal (zona browser) untuk pengelompokan riwayat. */
export function kunciHari(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
