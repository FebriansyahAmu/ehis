"use client";

// Satu order radiologi di Worklist — tampilan KARTU dan BARIS TABEL berbagi penanda yang sama: unit asal,
// prioritas (CITO/Segera), temuan kritis, tahap kerja, dan waktu layanan terhadap target. Tiap pemeriksaan
// menampilkan alat (modalitas) + Accession Number yang bisa disalin ke konsol alat (menautkan gambar DICOM
// ke order). Nama pasien = tautan ke ruang kerja order (stretched link) — hanya sesudah order diterima.
// Komponen shadcn: Button · Badge · Tooltip · Spinner.

import Link from "next/link";
import { AlertTriangle, Check, ChevronRight, Clock, ListChecks, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import AcsnChip from "@/components/shared/rad/AcsnChip";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import {
  berjalan, fmtMenit, fmtWaktuSingkat, LANGKAH, langkahSelesai, menitLayanan, PRIORITAS_BADGE, statusTat, TAHAP, UNIT_CFG,
  type RadItem,
} from "./radLanding";
import { KodeModalitas } from "./DeretModalitas";

export interface AksiRad {
  bolehTerima: boolean;
  busyId: string | null;
  onTerima: (it: RadItem) => void;
}

const MAKS_PERIKSA = 3;
const href = (it: RadItem) => `/ehis-care/radiologi/${it.id}`;

// ── Penanda ────────────────────────────────────────────────────────────────

const PENANDA = "h-5 gap-1 rounded-md px-1.5 text-[10px] font-semibold ring-1 ring-inset";
const adaPenanda = (it: RadItem) => it.prioritas !== "Rutin" || it.kritis > 0 || it.draf;

function Penanda({ it }: { it: RadItem }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      {it.prioritas !== "Rutin" && <Badge className={cn(PENANDA, PRIORITAS_BADGE[it.prioritas])}>{it.prioritas}</Badge>}
      {it.kritis > 0 && (
        <Badge className={cn(PENANDA, it.kritisBelum > 0 ? "bg-rose-50 text-rose-800 ring-rose-300" : "bg-white text-rose-700 ring-rose-200")}>
          <AlertTriangle aria-hidden="true" />
          Temuan kritis
          <span className="font-normal">· {it.kritisBelum > 0 ? "belum dilaporkan" : "sudah dilaporkan"}</span>
        </Badge>
      )}
      {it.draf && <Badge className={cn(PENANDA, "bg-slate-50 text-slate-700 ring-slate-200")}>Draf ekspertise</Badge>}
    </span>
  );
}

function UnitChip({ it }: { it: RadItem }) {
  const u = UNIT_CFG[it.unitAsal];
  return (
    <span className="inline-flex items-center gap-1 font-medium text-slate-600">
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", u.dot)} />
      <abbr title={it.unitAsal} className="no-underline">{u.singkat}</abbr>
    </span>
  );
}

function StatusBadge({ it }: { it: RadItem }) {
  const t = TAHAP[it.tahap];
  return (
    <Badge className={cn("h-5 gap-1.5 rounded-full px-2 text-[10px] font-semibold ring-1 ring-inset", t.badge)}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", t.dot)} />
      {t.label}
    </Badge>
  );
}

/** Waktu layanan: berjalan (dibanding target) atau total sampai laporan dirilis. */
function ChipTat({ it, now }: { it: RadItem; now: number }) {
  const m = menitLayanan(it, now);
  const s = statusTat(it, now);
  if (m === null || s === null) return null;
  const selesai = it.tahap === "selesai";
  const nada =
    s === "lewat" ? "bg-rose-50 text-rose-800 ring-rose-200"
      : s === "dekat" && !selesai ? "bg-amber-50 text-amber-800 ring-amber-200"
        : selesai ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-50 text-slate-600 ring-slate-200";
  const ket = s === "lewat" ? "lewat target" : selesai ? "tepat waktu" : s === "dekat" ? "mendekati target" : "dalam target";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className={cn("relative z-10 inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[10px] font-semibold tabular-nums ring-1 ring-inset outline-none focus-visible:ring-2 focus-visible:ring-ring", nada)}>
          <Clock aria-hidden="true" className="size-3" />
          {fmtMenit(m)}
          <span className="font-normal">/ {fmtMenit(it.targetMenit)}</span>
          <span className="sr-only">, {ket}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="text-xs">
        {selesai ? "Order masuk sampai laporan dirilis" : "Sejak order masuk"} · target {it.prioritas} ≤ {fmtMenit(it.targetMenit)} ({ket})
      </TooltipContent>
    </Tooltip>
  );
}

function Kemajuan({ it }: { it: RadItem }) {
  const n = langkahSelesai(it.tahap);
  if (n < 0) return null;
  return (
    <div className="flex items-center gap-1" role="img" aria-label={`${n} dari ${LANGKAH.length} langkah selesai: ${TAHAP[it.tahap].label}`}>
      {LANGKAH.map((l, i) => (
        <span key={l} title={l} className={cn("h-1 flex-1 rounded-full", i < n ? "bg-emerald-500" : i === n ? "bg-sky-400" : "bg-slate-200")} />
      ))}
    </div>
  );
}

function AksiTombol({ it, aksi }: { it: RadItem; aksi: AksiRad }) {
  if (it.tahap === "belum") {
    if (!aksi.bolehTerima) return <span className="text-[11px] text-muted-foreground">Menunggu diterima</span>;
    return (
      <Button size="xs" onClick={() => aksi.onTerima(it)} disabled={aksi.busyId !== null} className={SENTUH}>
        {aksi.busyId === it.id ? <Spinner className="size-3" /> : <Check aria-hidden="true" />}
        Terima<span className="sr-only"> order {it.namaPasien}, {it.noOrder}</span>
      </Button>
    );
  }
  const utama = it.tahap === "periksa" || it.tahap === "ekspertise";
  return (
    <Button asChild size="xs" variant={utama ? "default" : "outline"} className={cn(SENTUH, "z-10", !utama && "bg-white")}>
      <Link href={href(it)}>
        {it.draf ? "Lanjutkan draf" : TAHAP[it.tahap].aksi}<span className="sr-only"> radiologi {it.namaPasien}</span>
        <ChevronRight aria-hidden="true" />
      </Link>
    </Button>
  );
}

function pelaksana(it: RadItem): string {
  if (it.tahap === "selesai" && it.radiolog) return `Dibaca ${it.radiolog}`;
  if (it.draf && it.radiolog) return `Draf oleh ${it.radiolog}`;
  if (it.radiografer.length > 0) return `Diperiksa ${it.radiografer.join(", ")}`;
  return it.noOrder;
}

/** Persiapan pasien hanya berguna sebelum gambar diambil. */
function persiapanPasien(it: RadItem): string | null {
  if (it.tahap !== "belum" && it.tahap !== "periksa") return null;
  const p = [...new Set(it.items.map((i) => i.persiapan?.trim()).filter(Boolean))];
  return p.length ? p.join(" · ") : null;
}

const umur = (it: RadItem) => `${it.gender}${it.usia === null ? "" : ` · ${it.usia} th`}`;

// ── Kartu ─────────────────────────────────────────────────────────────────

export function KartuRad({ it, now, aksi }: { it: RadItem; now: number; aksi: AksiRad }) {
  const lebih = it.items.length - MAKS_PERIKSA;
  const persiapan = persiapanPasien(it);
  return (
    <article
      className={cn(
        "relative flex h-full flex-col gap-2.5 rounded-xl bg-white p-3 shadow-xs ring-1 ring-slate-200 transition-shadow hover:shadow-sm",
        "has-[a[data-kartu]:hover]:ring-teal-300 has-[a[data-kartu]:focus-visible]:ring-2 has-[a[data-kartu]:focus-visible]:ring-ring",
        it.tahap === "belum" && "ring-amber-200",
        it.prioritas === "CITO" && berjalan(it) && "ring-rose-300",
      )}
    >
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] leading-tight font-semibold text-slate-900">
            {it.tahap !== "belum"
              ? <Link href={href(it)} data-kartu="" className="outline-none after:absolute after:inset-0 after:rounded-xl">{it.namaPasien}</Link>
              : it.namaPasien}
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground tabular-nums">
            <UnitChip it={it} />
            <span aria-hidden="true">·</span>
            <span>{it.noRM}</span>
            <span aria-hidden="true">·</span>
            <span>{umur(it)}</span>
          </p>
        </div>
        <StatusBadge it={it} />
      </header>

      {adaPenanda(it) && <Penanda it={it} />}

      <ul className="flex flex-col gap-1.5 rounded-lg bg-slate-50 p-2" aria-label={`${it.items.length} pemeriksaan`}>
        {it.items.slice(0, MAKS_PERIKSA).map((p) => (
          <li key={p.id} className="flex items-start gap-2 text-[11px]">
            <KodeModalitas kode={p.modalitas} className="bg-white" />
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="min-w-0 flex-1 basis-28 leading-5 font-medium text-slate-800">
                {p.nama}
                {p.region && <span className="font-normal text-slate-500"> · {p.region}</span>}
              </span>
              {it.tahap !== "belum" && p.acsn && <AcsnChip acsn={p.acsn} pemeriksaan={p.nama} className="z-10" />}
            </div>
          </li>
        ))}
        {lebih > 0 && <li className="pl-9 text-[11px] text-muted-foreground">+{lebih} pemeriksaan lainnya</li>}
      </ul>

      {(it.klinis || persiapan) && (
        <div className="flex flex-col gap-1 text-[11px] leading-relaxed text-slate-600">
          {it.klinis && <p className="line-clamp-2"><span className="font-medium text-slate-700">Klinis:</span> {it.klinis}</p>}
          {persiapan && (
            <p className="flex items-start gap-1 text-sky-800">
              <ListChecks aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
              <span className="line-clamp-2"><span className="font-medium">Persiapan:</span> {persiapan}</span>
            </p>
          )}
        </div>
      )}

      <div className="mt-auto flex flex-col gap-2">
        <Kemajuan it={it} />
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="flex min-w-0 flex-1 basis-32 items-center gap-1 text-[11px] text-slate-600">
            <Stethoscope aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
            <span className="sr-only">Dokter pengirim </span>
            <span className="truncate">{it.dokter || "—"}</span>
          </span>
          <time dateTime={new Date(it.masukAt).toISOString()} className="text-[11px] text-muted-foreground tabular-nums">
            {fmtWaktuSingkat(it.masukAt, now)}
          </time>
          <ChipTat it={it} now={now} />
        </div>
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
        <span className="min-w-0 truncate text-[11px] text-muted-foreground tabular-nums">{pelaksana(it)}</span>
        <AksiTombol it={it} aksi={aksi} />
      </footer>
    </article>
  );
}

// ── Tabel ─────────────────────────────────────────────────────────────────

const KOLOM = ["Pasien", "Pemeriksaan", "Penanda", "Tahap", "Masuk", "Waktu layanan"];
const SEL = "border-b border-slate-100 px-3 py-2";

export function TabelRad({ items, now, aksi, judulId }: { items: readonly RadItem[]; now: number; aksi: AksiRad; judulId: string }) {
  return (
    <div
      role="region"
      aria-labelledby={judulId}
      tabIndex={0}
      className="relative max-h-[70vh] overflow-auto rounded-xl bg-white shadow-xs ring-1 ring-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <table className="w-full min-w-[58rem] border-separate border-spacing-0 text-xs">
        <thead className="sticky top-0 z-20 bg-slate-50 text-left text-[11px] text-slate-600">
          <tr>
            {KOLOM.map((h, i) => (
              <th key={h} scope="col" className={cn("border-b border-slate-200 px-3 py-2 font-medium", i === 0 && "sticky left-0 z-10 bg-slate-50")}>{h}</th>
            ))}
            <th scope="col" className="border-b border-slate-200 px-3 py-2"><span className="sr-only">Aksi</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.id} className="group align-top hover:bg-slate-50/70">
              {/* z-[15]: di atas chip TAT/aksi (z-10) saat tabel digulir mendatar, di bawah kepala tabel (z-20) */}
              <th scope="row" className="sticky left-0 z-[15] border-b border-slate-100 bg-white px-3 py-2 text-left font-normal group-hover:bg-slate-50">
                <span className="block max-w-56 truncate text-[13px] font-semibold text-slate-900">
                  {it.tahap !== "belum"
                    ? <Link href={href(it)} className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{it.namaPasien}</Link>
                    : it.namaPasien}
                </span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                  <UnitChip it={it} /> · {it.noRM} · {umur(it)}
                </span>
              </th>
              <td className={SEL}>
                <span className="flex items-center gap-1.5">
                  {it.modalitas.map((m) => <KodeModalitas key={m} kode={m} />)}
                  <span className="max-w-60 truncate text-slate-800">{it.items[0]?.nama ?? "—"}</span>
                </span>
                {it.items.length > 1 && <span className="mt-0.5 block text-[11px] text-muted-foreground">+{it.items.length - 1} pemeriksaan lain</span>}
              </td>
              <td className={SEL}>{adaPenanda(it) ? <Penanda it={it} /> : <span className="text-muted-foreground">—</span>}</td>
              <td className={SEL}><StatusBadge it={it} /></td>
              <td className={cn(SEL, "whitespace-nowrap text-slate-600 tabular-nums")}>
                <time dateTime={new Date(it.masukAt).toISOString()}>{fmtWaktuSingkat(it.masukAt, now)}</time>
              </td>
              <td className={SEL}><ChipTat it={it} now={now} /></td>
              <td className={cn(SEL, "text-right")}><AksiTombol it={it} aksi={aksi} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
