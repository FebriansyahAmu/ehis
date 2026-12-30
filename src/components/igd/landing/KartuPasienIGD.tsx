"use client";

// Kartu & baris pasien landing IGD. Tujuan utama (rekam medis) lewat pola "stretched link" pada
// NAMA — hanya untuk pasien yang sudah diterima (rekam order belum diterima dikunci server/gate).
// Aksi (Triase · Terima · Batalkan) tetap tombol native terpisah di atas lapisan tautan (z-10).
// Waktu: order disorot bila menunggu ≥ RESPON_MENIT; pasien ditangani disorot bila ≥ LAMA_TINGGAL_JAM.
// Komponen shadcn: Button · Tooltip.

import Link from "next/link";
import { BedDouble, ClipboardPlus, Clock, DoorOpen, Lock, Stethoscope, UserCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import {
  LAMA_TINGGAL_JAM, PENJAMIN_LABEL, RESPON_MENIT, fmtJam, inisial, type IgdItem,
} from "./igdLanding";
import { fmtDurasi, menitSejak } from "@/lib/time/durasi";
import { LencanaBelumDiadmisi, TriaseLencana } from "./igdUi";

export type AksiIgd = "triase" | "terima" | "batal";

export interface AksiProps {
  onAksi: (it: IgdItem, aksi: AksiIgd) => void;
  /** Tombol triase hanya untuk pengguna berizin `clinical.igd:create`. */
  bolehTriase: boolean;
}

const hrefRekam = (it: IgdItem) => `/ehis-care/igd/${it.id}`;

const AVATAR: Record<string, string> = {
  P1: "bg-rose-100 text-rose-800",
  P2: "bg-amber-100 text-amber-900",
  P3: "bg-emerald-50 text-emerald-800",
  P4: "bg-slate-200 text-slate-800",
};

export function AksiPasien({ it, onAksi, bolehTriase, padat = false }: AksiProps & { it: IgdItem; padat?: boolean }) {
  const tombolTriase = bolehTriase && it.tahap !== "Selesai" && (
    <Button
      variant={it.triase ? "ghost" : "outline"}
      size="xs"
      onClick={() => onAksi(it, "triase")}
      className={cn(SENTUH, "z-10", !it.triase && "border-dashed border-slate-400")}
    >
      <ClipboardPlus aria-hidden="true" />
      {it.triase ? (padat ? "Ulang" : "Triase ulang") : "Triase"}
      <span className="sr-only"> {it.nama}</span>
    </Button>
  );

  if (it.tahap === "Order") {
    return (
      <div className="flex items-center gap-1">
        {tombolTriase}
        <Button size="xs" onClick={() => onAksi(it, "terima")} className={cn(SENTUH, "z-10 bg-emerald-600 text-white hover:bg-emerald-700")}>
          <UserCheck aria-hidden="true" />
          Terima<span className="sr-only"> {it.nama}</span>
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => onAksi(it, "batal")}
              aria-label={`Batalkan order ${it.nama}`}
              className={cn(SENTUH, "z-10 text-rose-600 hover:bg-rose-50 hover:text-rose-700")}
            >
              <XCircle aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">Batalkan order</TooltipContent>
        </Tooltip>
      </div>
    );
  }
  if (it.tahap === "Dilayani") {
    return (
      <div className="flex items-center gap-2">
        {!it.triase && tombolTriase}
        {!padat && <span className="text-[11px] font-medium text-sky-700">Buka rekam medis →</span>}
      </div>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
      <Lock aria-hidden="true" className="size-3" /> Terkunci
    </span>
  );
}

export function Waktu({ it, now }: { it: IgdItem; now: number }) {
  if (it.tahap === "Selesai") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 text-slate-500 tabular-nums">
        <Clock aria-hidden="true" className="size-3 text-slate-400" />
        Selesai {it.selesaiIso ? fmtJam(it.selesaiIso) : "—"}
      </span>
    );
  }
  const m = menitSejak(it.waktuIso, now);
  const order = it.tahap === "Order";
  const lama = order ? m >= RESPON_MENIT : m >= LAMA_TINGGAL_JAM * 60;
  const kritis = lama && order && it.triase === "P1";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 tabular-nums",
        kritis ? "font-semibold text-rose-700" : lama ? "font-medium text-amber-800" : "text-slate-500",
      )}
      title={order ? `Datang ${it.jam} · waktu tanggap ≤ ${RESPON_MENIT} menit` : `Datang ${it.jam}`}
    >
      <Clock aria-hidden="true" className={cn("size-3", kritis ? "text-rose-600" : lama ? "text-amber-600" : "text-slate-400")} />
      {order ? "Tunggu" : "Di IGD"} {fmtDurasi(m)}
    </span>
  );
}

function Lokasi({ it }: { it: IgdItem }) {
  if (!it.ruangan && !it.bed) return <span className="text-[11px] text-slate-400 italic">Ruangan belum ditentukan</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
      {it.bed ? <BedDouble aria-hidden="true" className="size-3 shrink-0 text-slate-500" /> : <DoorOpen aria-hidden="true" className="size-3 shrink-0 text-slate-500" />}
      <span className="truncate">{[it.ruangan, it.bed].filter(Boolean).join(" · ")}</span>
    </span>
  );
}

const umurTeks = (it: IgdItem) => (it.umur === null ? "umur —" : `${it.umur} th`);

export function KartuPasienIGD({ it, now, ...aksi }: AksiProps & { it: IgdItem; now: number }) {
  const buka = it.tahap !== "Order";
  const selesai = it.tahap === "Selesai";
  return (
    <article
      aria-labelledby={`igd-${it.id}`}
      className={cn(
        "relative flex h-full flex-col rounded-xl bg-white shadow-xs ring-1 ring-transparent transition-[box-shadow,background-color]",
        buka && "has-[a:hover]:shadow-md has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring",
        !selesai && it.triase === "P1" && "ring-rose-200",
      )}
    >
      <header className="flex items-start gap-2.5 px-3.5 pt-3">
        <span
          aria-hidden="true"
          className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold", (it.triase && AVATAR[it.triase]) || "bg-slate-100 text-slate-600")}
        >
          {inisial(it.nama)}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={`igd-${it.id}`} className={cn("truncate text-[13px] font-semibold", selesai ? "text-slate-700" : "text-slate-900")}>
            {buka ? (
              <Link href={hrefRekam(it)} className="outline-none after:absolute after:inset-0 after:rounded-xl">{it.nama}</Link>
            ) : it.nama}
          </h3>
          <p className="truncate text-[11px] text-slate-500 tabular-nums">
            {it.noRM} · {it.gender} · {umurTeks(it)}
          </p>
        </div>
        <TriaseLencana triase={it.triase} />
      </header>

      <div className="flex flex-wrap items-center gap-1.5 px-3.5 pt-2.5">
        <Lokasi it={it} />
        {it.belumDiadmisi && <LencanaBelumDiadmisi />}
        <span className="text-[11px] text-slate-600">{PENJAMIN_LABEL[it.penjamin] ?? it.penjamin}</span>
      </div>

      <p className={cn("line-clamp-2 flex-1 px-3.5 pt-2 text-xs", it.keluhan ? "text-slate-700" : "text-slate-400 italic")}>
        {it.keluhan || "Keluhan belum diisi"}
      </p>

      <div className="flex items-center gap-2 px-3.5 pt-2 text-[11px]">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-slate-600">
          <Stethoscope aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
          <span className="truncate">{it.dokter ?? "DPJP belum ditetapkan"}</span>
        </span>
        <Waktu it={it} now={now} />
      </div>

      <footer className="mt-3 flex min-h-10 items-center justify-between gap-2 border-t border-slate-100 px-3.5 py-2">
        <span className="truncate text-[10px] text-slate-400 tabular-nums">{it.noKunjungan}</span>
        <AksiPasien it={it} {...aksi} />
      </footer>
    </article>
  );
}

/** Tampilan daftar — tabel semantik dalam region bergulir (bisa difokus papan ketik), kepala
 *  tabel lengket, kolom sekunder muncul mengikuti lebar wadah. */
export function TabelPasienIGD({ rows, now, caption, idCaption, ...aksi }: AksiProps & { rows: IgdItem[]; now: number; caption: string; idCaption: string }) {
  return (
    <div role="region" aria-labelledby={idCaption} tabIndex={0} className="relative max-h-[70vh] overflow-auto rounded-xl bg-white shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <table className="w-full border-separate border-spacing-0 text-left text-xs">
        <caption id={idCaption} className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-20 bg-slate-50 text-[11px] text-slate-500">
          <tr>
            <th scope="col" className="border-b border-slate-100 px-3 py-2 font-medium">Pasien</th>
            <th scope="col" className="border-b border-slate-100 px-3 py-2 font-medium">Triase</th>
            <th scope="col" className="hidden border-b border-slate-100 px-3 py-2 font-medium @3xl:table-cell">Keluhan</th>
            <th scope="col" className="hidden border-b border-slate-100 px-3 py-2 font-medium @4xl:table-cell">Ruangan · bed</th>
            <th scope="col" className="hidden border-b border-slate-100 px-3 py-2 font-medium @5xl:table-cell">DPJP</th>
            <th scope="col" className="border-b border-slate-100 px-3 py-2 font-medium">Waktu</th>
            <th scope="col" className="border-b border-slate-100 px-3 py-2 text-right font-medium">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((it) => {
            const buka = it.tahap !== "Order";
            return (
              <tr key={it.id} className={cn("relative transition-colors [&>*]:border-b [&>*]:border-slate-100 last:[&>*]:border-0", buka && "has-[a:hover]:bg-slate-50 has-[a:focus-visible]:bg-sky-50/60")}>
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  {buka ? (
                    <Link href={hrefRekam(it)} className="block truncate font-semibold text-slate-900 outline-none after:absolute after:inset-0">{it.nama}</Link>
                  ) : (
                    <span className="block truncate font-semibold text-slate-900">{it.nama}</span>
                  )}
                  <p className="text-[11px] text-slate-500 tabular-nums">{it.noRM} · {it.gender} · {umurTeks(it)}</p>
                  {it.belumDiadmisi && <LencanaBelumDiadmisi />}
                </th>
                <td className="px-3 py-2"><TriaseLencana triase={it.triase} ringkas /></td>
                <td className="hidden max-w-64 px-3 py-2 @3xl:table-cell">
                  <p className={cn("truncate", it.keluhan ? "text-slate-700" : "text-slate-400 italic")}>{it.keluhan || "Belum diisi"}</p>
                </td>
                <td className="hidden max-w-48 truncate px-3 py-2 text-slate-700 @4xl:table-cell">{[it.ruangan, it.bed].filter(Boolean).join(" · ") || "—"}</td>
                <td className="hidden max-w-48 truncate px-3 py-2 text-slate-700 @5xl:table-cell">{it.dokter ?? "—"}</td>
                <td className="px-3 py-2 text-[11px] whitespace-nowrap"><Waktu it={it} now={now} /></td>
                <td className="px-3 py-2 text-right"><div className="flex justify-end"><AksiPasien it={it} padat {...aksi} /></div></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
