"use client";

// Satu order resep di Worklist Farmasi — tampilan KARTU dan BARIS TABEL berbagi penanda yang sama:
// unit asal (titik), prioritas (CITO/Segera), penanda keselamatan (HAM · LASA · Narkotika/Psikotropika
// · Obat pulang), tahap kerja, dan waktu layanan terhadap target unit. Nama pasien = tautan ke ruang
// kerja order (stretched link di kartu) — hanya sesudah order diterima. Order yang belum diterima
// memakai tombol Terima. Komponen shadcn: Button · Badge · Tooltip.

import type { ComponentProps } from "react";
import Link from "next/link";
import { AlertTriangle, Check, ChevronRight, Clock, Home, ShieldAlert, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/ui/utils";
import {
  LANGKAH, PRIORITAS_BADGE, TAHAP, UNIT_CFG,
  fmtMenit, fmtWaktuSingkat, langkahSelesai, menitLayanan, statusTat,
  type ResepItem,
} from "./farmasiLanding";
import { NomorFarmasi } from "../antrean/NomorFarmasi";
import type { NomorResep } from "../antrean/useNomorResep";
import { urlResep } from "../urlResep";

export interface AksiResep {
  bolehTerima: boolean;
  busyId: string | null;
  onTerima: (it: ResepItem) => void;
  ditahan: (it: ResepItem) => boolean;
  onDitahan: (it: ResepItem) => void;
}

type TautanResepProps = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & { it: ResepItem; aksi: AksiResep };

function TautanResep({ it, aksi, ...tautan }: TautanResepProps) {
  const ditahan = aksi.ditahan(it);
  return (
    <Link
      {...tautan}
      href={urlResep(it.id)}
      aria-haspopup={ditahan ? "dialog" : undefined}
      onNavigate={(e) => {
        if (!ditahan) return;
        e.preventDefault();
        aksi.onDitahan(it);
      }}
    />
  );
}

// ── Penanda ────────────────────────────────────────────────────────────────

const PENANDA = "h-5 gap-1 rounded-md px-1.5 text-[10px] font-semibold ring-1 ring-inset";

const adaPenanda = (it: ResepItem) => it.hasHAM || it.adaLasa || it.adaNarPsi || !!it.isObatPulang || it.prioritas !== "Rutin";

export function PenandaResep({ it, className }: { it: ResepItem; className?: string }) {
  const n = it.items.filter((i) => i.isHAM).length;
  if (!adaPenanda(it)) return null;
  return (
    <span className={cn("flex flex-wrap items-center gap-1", className)}>
      {it.prioritas !== "Rutin" && <Badge className={cn(PENANDA, PRIORITAS_BADGE[it.prioritas])}>{it.prioritas}</Badge>}
      {it.hasHAM && (
        <Badge className={cn(PENANDA, "bg-rose-50 text-rose-800 ring-rose-200")} title="High-alert medication — verifikasi ganda">
          <AlertTriangle aria-hidden="true" />HAM{n > 1 && <span className="tabular-nums"> ×{n}</span>}
        </Badge>
      )}
      {it.adaLasa && (
        <Badge className={cn(PENANDA, "bg-amber-50 text-amber-800 ring-amber-200")} title="Look-alike sound-alike — periksa ulang nama obat">
          LASA
        </Badge>
      )}
      {it.adaNarPsi && (
        <Badge className={cn(PENANDA, "bg-slate-100 text-slate-700 ring-slate-300")} title="Narkotika / psikotropika — dicatat di register">
          <ShieldAlert aria-hidden="true" />N/P
        </Badge>
      )}
      {it.isObatPulang && (
        <Badge className={cn(PENANDA, "bg-sky-50 text-sky-800 ring-sky-200")} title="Obat untuk dibawa pulang">
          <Home aria-hidden="true" />Obat pulang
        </Badge>
      )}
    </span>
  );
}

export function UnitChip({ it }: { it: ResepItem }) {
  const u = UNIT_CFG[it.unit];
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", u.dot)} />
      <abbr title={it.unit} className="no-underline">{u.singkat}</abbr>
    </span>
  );
}

export function StatusBadge({ it }: { it: ResepItem }) {
  const t = TAHAP[it.tahap];
  return (
    <Badge className={cn("h-5 gap-1.5 rounded-full px-2 text-[10px] font-semibold ring-1 ring-inset", t.badge)}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", t.dot)} />
      {t.label}
    </Badge>
  );
}

/** Waktu layanan: berjalan (dibanding target) atau total sampai diserahkan. */
export function ChipTat({ it, now }: { it: ResepItem; now: number }) {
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
        {selesai ? "Waktu order masuk sampai obat diserahkan" : "Waktu sejak order masuk"} · target {it.unit} ≤ {it.targetMenit} menit
      </TooltipContent>
    </Tooltip>
  );
}

function Kemajuan({ it }: { it: ResepItem }) {
  const n = langkahSelesai(it.tahap);
  if (n < 0) return null;
  return (
    <div className="flex items-center gap-1" role="img" aria-label={`Langkah ${Math.min(n + 1, 4)} dari 4: ${TAHAP[it.tahap].label}`}>
      {LANGKAH.map((l, i) => (
        <span
          key={l}
          title={l}
          className={cn(
            "h-1 flex-1 rounded-full",
            i < n ? "bg-emerald-500" : i === n ? "bg-sky-400" : "bg-slate-200",
          )}
        />
      ))}
    </div>
  );
}

export function AksiTombol({ it, aksi, biasa = false, className }: { it: ResepItem; aksi: AksiResep; biasa?: boolean; className?: string }) {
  const t = TAHAP[it.tahap];
  if (it.tahap === "belum") {
    if (!aksi.bolehTerima) return <span className={cn("text-[11px] text-muted-foreground", className)}>Menunggu diterima</span>;
    const sibuk = aksi.busyId === it.id;
    return (
      <Button
        size="xs"
        variant={biasa ? "outline" : "default"}
        onClick={() => aksi.onTerima(it)}
        disabled={aksi.busyId !== null}
        className={cn("relative z-10", biasa && "bg-white", className)}
      >
        {sibuk ? <Spinner className="size-3" /> : <Check aria-hidden="true" />}
        Terima<span className="sr-only"> order {it.noOrder} · {it.namaPasien}</span>
      </Button>
    );
  }
  const utama = !biasa && (it.tahap === "telaah" || it.tahap === "siapkan" || it.tahap === "serahkan");
  return (
    <Button asChild size="xs" variant={utama ? "default" : "outline"} className={cn("relative z-10", !utama && "bg-white", className)}>
      <TautanResep it={it} aksi={aksi}>
        {t.aksi}<span className="sr-only"> resep {it.namaPasien}</span>
        <ChevronRight aria-hidden="true" />
      </TautanResep>
    </Button>
  );
}

// ── Kartu ─────────────────────────────────────────────────────────────────

export function KartuResep({ it, now, aksi, nomor }: { it: ResepItem; now: number; aksi: AksiResep; nomor: NomorResep | null }) {
  const tautan = it.tahap !== "belum";
  const lebih = it.items.length - 3;
  return (
    <article
      className={cn(
        "relative flex h-full flex-col gap-2.5 rounded-xl bg-white p-3 shadow-xs ring-1 ring-slate-200 transition-shadow",
        "hover:shadow-sm hover:ring-slate-300",
        it.tahap === "belum" && "ring-amber-200",
        it.prioritas === "CITO" && it.tahap !== "selesai" && it.tahap !== "kembali" && "ring-rose-200",
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] leading-tight font-semibold text-slate-900">
            {tautan ? (
              <TautanResep it={it} aksi={aksi} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring">
                {it.namaPasien}
              </TautanResep>
            ) : it.namaPasien}
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground tabular-nums">
            <UnitChip it={it} />
            <span aria-hidden="true">·</span>
            <span>{it.noRM}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{it.noOrder}</span>
          </p>
        </div>
        <StatusBadge it={it} />
      </div>

      {nomor && <NomorFarmasi it={it} nomor={nomor} />}
      <PenandaResep it={it} />

      <ul className="flex flex-col gap-1 rounded-lg bg-slate-50 px-2.5 py-2" aria-label={`${it.items.length} obat`}>
        {it.items.slice(0, 3).map((o) => (
          <li key={o.id} className="flex items-baseline gap-2 text-[11px]">
            <span aria-hidden="true" className={cn("size-1.5 shrink-0 translate-y-[-1px] rounded-full", o.isHAM ? "bg-rose-500" : "bg-slate-300")} />
            <span className={cn("min-w-0 flex-1 truncate font-medium", o.isHAM ? "text-rose-900" : "text-slate-700")}>{o.namaObat}</span>
            <span className="shrink-0 text-slate-500 tabular-nums">{[o.signa || o.dosis, o.jumlah ? `×${o.jumlah}` : ""].filter(Boolean).join(" ")}</span>
          </li>
        ))}
        {lebih > 0 && <li className="pl-3.5 text-[11px] text-muted-foreground">+{lebih} obat lainnya</li>}
      </ul>

      <Kemajuan it={it} />

      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span className="flex min-w-0 flex-1 basis-32 items-center gap-1 text-[11px] text-slate-600">
          <Stethoscope aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
          <span className="truncate">{it.dokterPeminta || "—"}</span>
        </span>
        <time dateTime={new Date(it.masukAt).toISOString()} className="text-[11px] text-muted-foreground tabular-nums">
          {fmtWaktuSingkat(it.masukAt, now)}
        </time>
        <ChipTat it={it} now={now} />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
        <span className="truncate text-[11px] text-muted-foreground">
          {it.telaah?.result === "Dikembalikan" && it.telaah.alasanKembali
            ? <span className="text-rose-800">Alasan: {it.telaah.alasanKembali}</span>
            : it.depoNama ? <>Depo {it.depoNama}</> : `${it.items.length} obat`}
        </span>
        <AksiTombol it={it} aksi={aksi} />
      </div>
    </article>
  );
}

// ── Baris tabel ───────────────────────────────────────────────────────────

export function TabelResep({ items, now, aksi, nomor, judulId }: { items: readonly ResepItem[]; now: number; aksi: AksiResep; nomor: NomorResep | null; judulId: string }) {
  const kolom = ["Pasien", ...(nomor ? ["Nomor antrean"] : []), "Penanda", "Obat", "Tahap", "Masuk", "Waktu layanan", ""];
  return (
    <div role="region" aria-labelledby={judulId} tabIndex={0} className="max-h-[70vh] overflow-auto rounded-xl bg-white shadow-xs ring-1 ring-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <table className="w-full min-w-[56rem] border-separate border-spacing-0 text-xs">
        <thead className="sticky top-0 z-20 bg-slate-50 text-left text-[11px] text-slate-600">
          <tr>
            {kolom.map((h, i) => (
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
                  {it.tahap !== "belum" ? <TautanResep it={it} aksi={aksi} className="rounded-sm hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">{it.namaPasien}</TautanResep> : it.namaPasien}
                </span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                  <UnitChip it={it} /> · {it.noRM}
                </span>
              </th>
              {nomor && <td className="border-b border-slate-100 px-3 py-2"><NomorFarmasi it={it} nomor={nomor} /></td>}
              <td className="border-b border-slate-100 px-3 py-2">{adaPenanda(it) ? <PenandaResep it={it} /> : <span className="text-muted-foreground">—</span>}</td>
              <td className="border-b border-slate-100 px-3 py-2">
                <span className="block max-w-64 truncate text-slate-700">{it.items[0]?.namaObat ?? "—"}</span>
                {it.items.length > 1 && <span className="text-[11px] text-muted-foreground">+{it.items.length - 1} obat lain</span>}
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
