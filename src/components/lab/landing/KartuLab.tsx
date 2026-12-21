"use client";

// Satu order lab di Worklist — tampilan KARTU dan BARIS TABEL berbagi penanda yang sama: unit asal
// (titik), prioritas (CITO/Segera), nilai kritis, tahap kerja, dan waktu layanan terhadap target.
// Nama pasien = tautan ke ruang kerja order (stretched link di kartu) — hanya sesudah order diterima;
// order yang belum diterima memakai tombol Terima. Komponen shadcn: Button · Badge · Tooltip · Spinner.

import Link from "next/link";
import { AlertTriangle, Check, ChevronRight, Clock, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/ui/utils";
import { KATEGORI_CFG } from "../labShared";
import {
  LANGKAH, PRIORITAS_BADGE, TAHAP, UNIT_CFG,
  fmtMenit, fmtWaktuSingkat, langkahSelesai, menitLayanan, statusTat,
  type LabItem,
} from "./labLanding";

export interface AksiLab {
  bolehTerima: boolean;
  busyId: string | null;
  onTerima: (it: LabItem) => void;
}

const href = (it: LabItem) => `/ehis-care/laboratorium/${it.id}`;

// ── Penanda ────────────────────────────────────────────────────────────────

const PENANDA = "h-5 gap-1 rounded-md px-1.5 text-[10px] font-semibold ring-1 ring-inset";

const adaPenanda = (it: LabItem) => it.prioritas !== "Rutin" || it.kritis > 0;

export function PenandaLab({ it, className }: { it: LabItem; className?: string }) {
  if (!adaPenanda(it)) return null;
  return (
    <span className={cn("flex flex-wrap items-center gap-1", className)}>
      {it.prioritas !== "Rutin" && <Badge className={cn(PENANDA, PRIORITAS_BADGE[it.prioritas])}>{it.prioritas}</Badge>}
      {it.kritis > 0 && (
        <Badge
          className={cn(PENANDA, it.kritisBelum > 0 ? "bg-rose-50 text-rose-800 ring-rose-300" : "bg-rose-50/60 text-rose-700 ring-rose-200")}
          title={it.kritisBelum > 0 ? "Nilai kritis belum dikonfirmasi ke dokter pengirim" : "Nilai kritis sudah dilaporkan ke dokter pengirim"}
        >
          <AlertTriangle aria-hidden="true" />
          Kritis{it.kritis > 1 && <span className="tabular-nums"> ×{it.kritis}</span>}
          {it.kritisBelum > 0 && <span className="font-normal"> · belum dilaporkan</span>}
        </Badge>
      )}
    </span>
  );
}

export function UnitChip({ it }: { it: LabItem }) {
  const u = UNIT_CFG[it.unitAsal];
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", u.dot)} />
      <abbr title={it.unitAsal} className="no-underline">{u.singkat}</abbr>
    </span>
  );
}

export function StatusBadge({ it }: { it: LabItem }) {
  const t = TAHAP[it.tahap];
  return (
    <Badge className={cn("h-5 gap-1.5 rounded-full px-2 text-[10px] font-semibold ring-1 ring-inset", t.badge)}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", t.dot)} />
      {t.label}
    </Badge>
  );
}

/** Waktu layanan: berjalan (dibanding target) atau total sampai hasil dirilis. */
export function ChipTat({ it, now }: { it: LabItem; now: number }) {
  const m = menitLayanan(it, now);
  const s = statusTat(it, now);
  if (m === null || s === null) return null;
  const selesai = it.tahap === "selesai";
  const nada =
    s === "lewat" ? "bg-rose-50 text-rose-800 ring-rose-200"
      : s === "dekat" ? "bg-amber-50 text-amber-800 ring-amber-200"
        : selesai ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-50 text-slate-600 ring-slate-200";
  const ket = selesai ? (s === "lewat" ? "lewat target" : "tepat waktu") : s === "lewat" ? "lewat target" : s === "dekat" ? "mendekati target" : "dalam target";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className={cn("relative z-10 inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[10px] font-semibold tabular-nums ring-1 ring-inset outline-none focus-visible:ring-2 focus-visible:ring-ring", nada)}>
          <Clock aria-hidden="true" className="size-3" />
          {fmtMenit(m)}
          <span className="font-normal opacity-75">/ {it.targetMenit}</span>
          <span className="sr-only"> menit target, {ket}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="text-xs">
        {selesai ? "Waktu order masuk sampai hasil dirilis" : "Waktu sejak order masuk"} · target{" "}
        {it.prioritas === "CITO" ? "CITO" : it.unitAsal} ≤ {it.targetMenit} menit
      </TooltipContent>
    </Tooltip>
  );
}

function Kemajuan({ it }: { it: LabItem }) {
  const n = langkahSelesai(it.tahap);
  if (n < 0) return null;
  return (
    <div className="flex items-center gap-1" role="img" aria-label={`Langkah ${Math.min(n + 1, 4)} dari 4: ${TAHAP[it.tahap].label}`}>
      {LANGKAH.map((l, i) => (
        <span
          key={l}
          title={l}
          className={cn("h-1 flex-1 rounded-full", i < n ? "bg-emerald-500" : i === n ? "bg-sky-400" : "bg-slate-200")}
        />
      ))}
    </div>
  );
}

function AksiTombol({ it, aksi, className }: { it: LabItem; aksi: AksiLab; className?: string }) {
  const t = TAHAP[it.tahap];
  if (it.tahap === "belum") {
    if (!aksi.bolehTerima) return <span className={cn("text-[11px] text-muted-foreground", className)}>Menunggu diterima</span>;
    const sibuk = aksi.busyId === it.id;
    return (
      <Button size="xs" onClick={() => aksi.onTerima(it)} disabled={aksi.busyId !== null} className={cn("relative z-10", className)}>
        {sibuk ? <Spinner className="size-3" /> : <Check aria-hidden="true" />}
        Terima<span className="sr-only"> order {it.noOrder} · {it.namaPasien}</span>
      </Button>
    );
  }
  const utama = it.tahap === "hasil" || it.tahap === "validasi";
  return (
    <Button asChild size="xs" variant={utama ? "default" : "outline"} className={cn("relative z-10", !utama && "bg-white", className)}>
      <Link href={href(it)}>
        {t.aksi}<span className="sr-only"> order lab {it.namaPasien}</span>
        <ChevronRight aria-hidden="true" />
      </Link>
    </Button>
  );
}

function KeteranganBawah({ it }: { it: LabItem }) {
  if (it.tahap === "selesai" && it.validatorHasil) return <>Divalidasi {it.validatorHasil}</>;
  if (it.tahap === "validasi" && it.analisHasil) return <>Hasil oleh {it.analisHasil}</>;
  if (it.catatan) return <span title={it.catatan}>Catatan: {it.catatan}</span>;
  return <>{it.items.length} pemeriksaan</>;
}

// ── Kartu ─────────────────────────────────────────────────────────────────

export function KartuLab({ it, now, aksi }: { it: LabItem; now: number; aksi: AksiLab }) {
  const tautan = it.tahap !== "belum";
  const lebih = it.items.length - 4;
  const aktif = it.tahap !== "selesai" && it.tahap !== "ditolak";
  return (
    <article
      className={cn(
        "relative flex h-full flex-col gap-2.5 rounded-xl bg-white p-3 shadow-xs ring-1 ring-slate-200 transition-shadow",
        "hover:shadow-sm hover:ring-slate-300",
        it.tahap === "belum" && "ring-amber-200",
        it.prioritas === "CITO" && aktif && "ring-rose-200",
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] leading-tight font-semibold text-slate-900">
            {tautan ? (
              <Link href={href(it)} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring">
                {it.namaPasien}
              </Link>
            ) : it.namaPasien}
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground tabular-nums">
            <UnitChip it={it} />
            <span aria-hidden="true">·</span>
            <span>{it.noRM}</span>
            <span aria-hidden="true">·</span>
            <span>{it.gender} · {it.usia} th</span>
          </p>
        </div>
        <StatusBadge it={it} />
      </div>

      <PenandaLab it={it} />

      <ul className="flex flex-col gap-1 rounded-lg bg-slate-50 px-2.5 py-2" aria-label={`${it.items.length} pemeriksaan`}>
        {it.items.slice(0, 4).map((t) => {
          const k = KATEGORI_CFG[t.kategori];
          return (
            <li key={t.id} className="flex items-baseline gap-2 text-[11px]">
              <span aria-hidden="true" className={cn("size-1.5 shrink-0 translate-y-[-1px] rounded-full", k.dot)} />
              <span className="min-w-0 flex-1 truncate font-medium text-slate-700">{t.nama}</span>
              <abbr title={t.kategori} className="shrink-0 text-slate-500 no-underline">{k.abbrev}</abbr>
            </li>
          );
        })}
        {lebih > 0 && <li className="pl-3.5 text-[11px] text-muted-foreground">+{lebih} pemeriksaan lainnya</li>}
      </ul>

      <Kemajuan it={it} />

      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span className="flex min-w-0 flex-1 basis-32 items-center gap-1 text-[11px] text-slate-600">
          <Stethoscope aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
          <span className="truncate">{it.dokter || "—"}</span>
        </span>
        <time dateTime={new Date(it.masukAt).toISOString()} className="text-[11px] text-muted-foreground tabular-nums">
          {fmtWaktuSingkat(it.masukAt, now)}
        </time>
        <ChipTat it={it} now={now} />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
        <span className="min-w-0 truncate text-[11px] text-muted-foreground"><KeteranganBawah it={it} /></span>
        <AksiTombol it={it} aksi={aksi} />
      </div>
    </article>
  );
}

// ── Tabel ─────────────────────────────────────────────────────────────────

export function TabelLab({ items, now, aksi, judulId }: { items: readonly LabItem[]; now: number; aksi: AksiLab; judulId: string }) {
  return (
    <div role="region" aria-labelledby={judulId} tabIndex={0} className="max-h-[70vh] overflow-auto rounded-xl bg-white shadow-xs ring-1 ring-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <table className="w-full min-w-[56rem] border-separate border-spacing-0 text-xs">
        <thead className="sticky top-0 z-20 bg-slate-50 text-left text-[11px] text-slate-600">
          <tr>
            {["Pasien", "Penanda", "Pemeriksaan", "Tahap", "Masuk", "Waktu layanan", ""].map((h, i) => (
              <th key={i} scope="col" className={cn("border-b border-slate-200 px-3 py-2 font-medium", i === 0 && "sticky left-0 z-10 bg-slate-50")}>
                {h || <span className="sr-only">Aksi</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.id} className="group align-top hover:bg-slate-50/70">
              <th scope="row" className="sticky left-0 z-10 border-b border-slate-100 bg-white px-3 py-2 text-left font-normal group-hover:bg-slate-50">
                <span className="block max-w-56 truncate text-[13px] font-semibold text-slate-900">
                  {it.tahap !== "belum"
                    ? <Link href={href(it)} className="rounded-sm hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">{it.namaPasien}</Link>
                    : it.namaPasien}
                </span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                  <UnitChip it={it} /> · {it.noRM}
                </span>
              </th>
              <td className="border-b border-slate-100 px-3 py-2">{adaPenanda(it) ? <PenandaLab it={it} /> : <span className="text-muted-foreground">—</span>}</td>
              <td className="border-b border-slate-100 px-3 py-2">
                <span className="block max-w-64 truncate text-slate-700">{it.items[0]?.nama ?? "—"}</span>
                {it.items.length > 1 && <span className="text-[11px] text-muted-foreground">+{it.items.length - 1} pemeriksaan lain</span>}
              </td>
              <td className="border-b border-slate-100 px-3 py-2"><StatusBadge it={it} /></td>
              <td className="border-b border-slate-100 px-3 py-2 whitespace-nowrap text-slate-600 tabular-nums">
                <time dateTime={new Date(it.masukAt).toISOString()}>{fmtWaktuSingkat(it.masukAt, now)}</time>
              </td>
              <td className="border-b border-slate-100 px-3 py-2"><ChipTat it={it} now={now} /></td>
              <td className="border-b border-slate-100 px-3 py-2 text-right"><AksiTombol it={it} aksi={aksi} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
