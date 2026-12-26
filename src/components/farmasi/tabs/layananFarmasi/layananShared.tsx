"use client";

// Potongan UI bersama tab Layanan Farmasi (Telaah · Siapkan & serahkan · Dokumen · Riwayat).
// Palet: emerald = selesai/aksen · rose = HAM & alergi · amber = LASA & belum lengkap ·
// sky = informasi · slate = netral. Status tak pernah hanya warna — selalu ikon + teks.

import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Circle, Home, ShieldAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { isNarPsi, type FarmasiOrderItem } from "@/components/farmasi/farmasiShared";

export function fmtRupiah(n: number): string {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
}

export const satuan = (it: FarmasiOrderItem) => it.satuanObat;

export function TeksLasa({ item: { namaObat, mirip } }: { item: FarmasiOrderItem }) {
  return mirip.length > 0
    ? <><span className="font-semibold">{namaObat}</span>, bukan <span className="font-semibold">{mirip.join(" atau ")}</span></>
    : <>Nama dan kemasan <span className="font-semibold">{namaObat}</span> sudah dibandingkan dengan obat yang mirip</>;
}

// ── Penanda per obat ──────────────────────────────────────────────────────────

const PENANDA = "h-5 gap-1 rounded-md px-1.5 text-[10px] font-semibold ring-1 ring-inset";

export function PenandaObat({ item, pulang, className }: { item: FarmasiOrderItem; pulang?: boolean; className?: string }) {
  const diLuar = item.isFormularium === null ? "Tidak ada di master Obat" : !item.isFormularium && "Di luar formularium";
  if (!item.isHAM && !item.isLASA && !isNarPsi(item) && !diLuar && !pulang) return null;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      {item.isHAM && (
        <Badge className={cn(PENANDA, "bg-rose-50 text-rose-800 ring-rose-200")} title="High-alert medication — verifikasi ganda">
          <AlertTriangle aria-hidden="true" />HAM
        </Badge>
      )}
      {item.isLASA && (
        <Badge className={cn(PENANDA, "bg-amber-50 text-amber-800 ring-amber-200")} title="Look-alike sound-alike — periksa ulang nama obat">
          LASA
        </Badge>
      )}
      {isNarPsi(item) && (
        <Badge className={cn(PENANDA, "bg-slate-100 text-slate-700 ring-slate-300")} title={`${item.kategori} — dicatat di register N/P`}>
          <ShieldAlert aria-hidden="true" />{item.kategori === "Narkotika" ? "Narkotika" : "Psikotropika"}
        </Badge>
      )}
      {diLuar && <Badge className={cn(PENANDA, "bg-white text-slate-600 ring-slate-300")}>{diLuar}</Badge>}
      {pulang && (
        <Badge className={cn(PENANDA, "bg-sky-50 text-sky-800 ring-sky-200")} title="Obat untuk dibawa pulang">
          <Home aria-hidden="true" />Obat pulang
        </Badge>
      )}
    </span>
  );
}

// ── Bagian (kartu ber-judul) ──────────────────────────────────────────────────

export function Bagian({
  id, judul, keterangan, ikon: Ikon, aksi, children, className,
}: {
  id: string;
  judul: ReactNode;
  keterangan?: ReactNode;
  ikon?: LucideIcon;
  aksi?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("rounded-xl border border-slate-200 bg-white", className)}>
      <header className="flex flex-wrap items-start gap-x-3 gap-y-1.5 border-b border-slate-100 px-4 py-3">
        {Ikon && (
          <span aria-hidden="true" className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">
            <Ikon className="size-3.5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 id={id} className="text-sm font-semibold text-slate-900">{judul}</h3>
          {keterangan && <p className="mt-0.5 text-xs text-slate-500">{keterangan}</p>}
        </div>
        {aksi && <div className="flex shrink-0 items-center gap-2">{aksi}</div>}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

// ── Baris centang (label membungkus seluruh baris → area sentuh lebar) ────────

export function BarisCentang({
  id, checked, onChange, children, keterangan, invalid, disabled, className,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
  keterangan?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex min-h-8 cursor-pointer pointer-coarse:min-h-11 items-start gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-50",
        checked && "bg-emerald-50/50 hover:bg-emerald-50",
        invalid && !checked && "bg-amber-50/60 ring-1 ring-amber-200 ring-inset",
        disabled && "cursor-not-allowed opacity-60 hover:bg-transparent",
        className,
      )}
    >
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        aria-invalid={invalid && !checked ? true : undefined}
        onCheckedChange={(v) => onChange(v === true)}
        className="mt-0.5 data-[state=checked]:border-emerald-600 data-[state=checked]:bg-emerald-600"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-xs leading-relaxed text-slate-800">{children}</span>
        {keterangan && <span className="mt-0.5 block text-[11px] text-slate-500">{keterangan}</span>}
      </span>
    </label>
  );
}

// ── Kemajuan (angka + bilah, angka = sumber kebenaran untuk pembaca layar) ────

export function Kemajuan({ n, total, className }: { n: number; total: number; className?: string }) {
  const penuh = total > 0 && n >= total;
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span aria-hidden="true" className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
        <span
          className={cn("block h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none", penuh ? "bg-emerald-500" : "bg-amber-400")}
          style={{ width: `${total ? Math.min(100, (n / total) * 100) : 0}%` }}
        />
      </span>
      <span className={cn("text-[11px] font-semibold tabular-nums", penuh ? "text-emerald-700" : "text-slate-600")}>
        {n}/{total}
      </span>
    </span>
  );
}

// ── Baris ringkasan syarat (✓ / ○ + teks) ─────────────────────────────────────

export function SyaratBaris({ ok, children, keterangan, onPilih }: {
  ok: boolean;
  children: ReactNode;
  keterangan?: ReactNode;
  /** Bila diisi → baris jadi tombol yang memindahkan fokus ke isian terkait. */
  onPilih?: () => void;
}) {
  const isi = (
    <>
      {ok
        ? <CheckCircle2 aria-hidden="true" className="mt-px size-3.5 shrink-0 text-emerald-600" />
        : <Circle aria-hidden="true" className="mt-px size-3.5 shrink-0 text-slate-300" />}
      <span className="min-w-0 flex-1">
        <span className={cn("text-xs", ok ? "text-slate-700" : "text-slate-600")}>{children}</span>
        <span className="sr-only">{ok ? " — terpenuhi" : " — belum"}</span>
      </span>
      {keterangan && <span className="shrink-0 text-[11px] tabular-nums text-slate-500">{keterangan}</span>}
    </>
  );
  if (onPilih && !ok) {
    return (
      <li>
        <button type="button" onClick={onPilih} className="flex w-full items-start gap-2 rounded-md px-1.5 py-1 text-left transition-colors outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring">
          {isi}
        </button>
      </li>
    );
  }
  return <li className="flex items-start gap-2 px-1.5 py-1">{isi}</li>;
}

// ── Kunci kecil "nilai: label" ────────────────────────────────────────────────

export function Info({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-[11px] text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-xs font-medium break-words text-slate-800">{children}</dd>
    </div>
  );
}

// ── Tahap belum bisa dikerjakan (mis. order belum diterima / dibatalkan) ──────

export function TahapBelumSiap({ ikon: Ikon, judul, pesan, aksi }: {
  ikon: LucideIcon;
  judul: string;
  pesan: ReactNode;
  aksi?: ReactNode;
}) {
  return (
    <Empty className="rounded-xl bg-white py-10 ring-1 ring-slate-200">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Ikon aria-hidden="true" /></EmptyMedia>
        <EmptyTitle className="text-sm">{judul}</EmptyTitle>
        <EmptyDescription className="text-xs">{pesan}</EmptyDescription>
      </EmptyHeader>
      {aksi}
    </Empty>
  );
}
