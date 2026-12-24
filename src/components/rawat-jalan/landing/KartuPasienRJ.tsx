"use client";

// Kartu & baris pasien worklist Rawat Jalan. Tujuan utama (rekam medis) lewat pola "stretched
// link" pada NAMA — hanya bila rekam boleh dibuka (Dilayani/Selesai); tombol aksi antrean
// (Panggil · Terima · Panggil ulang · Batal) tetap kontrol native terpisah di atas lapisan
// tautan. Status = titik + label; waktu tunggu pra-pelayanan disorot amber > 60 menit.
// Komponen shadcn: Button · Tooltip · Spinner.

import Link from "next/link";
import { BellRing, Clock, Lock, PhoneCall, Stethoscope, Undo2, UserCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/ui/utils";
import { PENJAMIN_CFG } from "../rjShared";
import { bisaBukaRekam, fmtDurasi, fmtYmd, inisial, isPraLayanan, menitSejak, TUNGGU_LAMA, type RJItem } from "./rjLanding";
import { PoliChip, SENTUH, StatusLencana } from "./rjUi";

export type AksiRJ = "call" | "recall" | "receive";
export type AksiBusy = { id: string; aksi: AksiRJ } | null;

export interface AksiProps {
  busy: AksiBusy;
  onAksi: (it: RJItem, aksi: AksiRJ) => void;
  bolehBatal: (it: RJItem) => boolean;
  onBatal: (it: RJItem) => void;
}

const hrefRekam = (it: RJItem) => `/ehis-care/rawat-jalan/${it.id}`;
const AVATAR: Record<string, string> = {
  Dilayani: "bg-sky-100 text-sky-800",
  Dipanggil: "bg-amber-100 text-amber-800",
  Selesai: "bg-emerald-50 text-emerald-700",
};

/** Tombol aksi antrean per status. Teks "sedang dilayani/terkunci" untuk status pasca-terima. */
export function AksiPasien({ it, busy, onAksi, bolehBatal, onBatal, padat = false }: AksiProps & { it: RJItem; padat?: boolean }) {
  const sibuk = busy?.id === it.id;
  const lagi = (a: AksiRJ) => sibuk && busy?.aksi === a;
  const tekan = (a: AksiRJ) => () => { if (!busy) onAksi(it, a); };
  const batal = bolehBatal(it) && (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => { if (!busy) onBatal(it); }}
          aria-disabled={!!busy}
          aria-label={`Batalkan kunjungan ${it.nama}`}
          className={cn(SENTUH, "z-10 text-rose-600 hover:bg-rose-50 hover:text-rose-700 aria-disabled:opacity-50")}
        >
          <XCircle aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" className="text-xs">Batalkan kunjungan</TooltipContent>
    </Tooltip>
  );

  if (it.order === "Belum_Hadir") {
    return (
      <div className="flex min-w-0 items-center gap-1">
        <span className="truncate text-[11px] text-slate-600">Belum check-in</span>
        {batal}
      </div>
    );
  }
  if (it.order === "Order_Masuk" && !it.bisaDiterima) {
    return (
      <div className="flex items-center gap-1">
        <Button size="xs" onClick={tekan("call")} aria-disabled={!!busy} className={cn(SENTUH, "z-10 aria-disabled:opacity-60")}>
          {lagi("call") ? <Spinner /> : <PhoneCall aria-hidden="true" />}
          Panggil<span className="sr-only"> {it.nama}</span>
        </Button>
        {batal}
      </div>
    );
  }
  if (isPraLayanan(it.order)) {
    return (
      <div className="flex items-center gap-1">
        <Button
          size="xs"
          onClick={tekan("receive")}
          aria-disabled={!!busy}
          className={cn(SENTUH, "z-10 bg-emerald-600 text-white hover:bg-emerald-700 aria-disabled:opacity-60")}
        >
          {lagi("receive") ? <Spinner /> : <UserCheck aria-hidden="true" />}
          Terima<span className="sr-only"> {it.nama}</span>
        </Button>
        {!it.terlewat && (
          <Button variant="outline" size="xs" onClick={tekan("recall")} aria-disabled={!!busy} className={cn(SENTUH, "z-10 aria-disabled:opacity-60")}>
            {lagi("recall") ? <Spinner /> : <BellRing aria-hidden="true" />}
            {padat ? "Ulang" : "Panggil ulang"}<span className="sr-only"> {it.nama}</span>
          </Button>
        )}
        {batal}
      </div>
    );
  }
  if (it.order === "Dilayani") {
    return <span className="text-[11px] font-medium text-sky-700">Buka rekam medis →</span>;
  }
  if (it.order === "Selesai") {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
        <Lock aria-hidden="true" className="size-3" /> Terkunci
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700">
      <Undo2 aria-hidden="true" className="size-3" /> Kembali ke loket
    </span>
  );
}

function NomorAntrean({ nomor }: { nomor: string }) {
  return (
    <span className="shrink-0 rounded-md bg-sky-50 px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-sky-800 tabular-nums">
      <span className="sr-only">Nomor antrean </span>
      {nomor}
    </span>
  );
}

function Waktu({ it, now }: { it: RJItem; now: number }) {
  if (isPraLayanan(it.order) && !it.terlewat) {
    const m = menitSejak(it.waktuIso, now);
    const lama = m >= TUNGGU_LAMA;
    return (
      <span className={cn("inline-flex shrink-0 items-center gap-1 tabular-nums", lama ? "font-medium text-amber-800" : "text-slate-500")} title={`Terdaftar ${it.jam}`}>
        <Clock aria-hidden="true" className={cn("size-3", lama ? "text-amber-600" : "text-slate-400")} />
        Tunggu {fmtDurasi(m)}
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-slate-500 tabular-nums">
      <Clock aria-hidden="true" className="size-3 text-slate-400" />
      {it.terlewat || it.order === "Belum_Hadir" ? `${fmtYmd(it.tanggal)}, ${it.jam}` : it.jam}
    </span>
  );
}

export function KartuPasienRJ({ it, now, ...aksi }: AksiProps & { it: RJItem; now: number }) {
  const buka = bisaBukaRekam(it.order);
  const redup = it.order === "Selesai" || it.order === "Dikembalikan_Admisi";
  return (
    <article
      aria-labelledby={`rj-${it.id}`}
      className={cn(
        "relative flex h-full flex-col rounded-xl bg-white shadow-xs ring-1 ring-transparent transition-[box-shadow,background-color]",
        buka && "has-[a:hover]:shadow-md has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring",
        it.order === "Dipanggil" && "ring-amber-200",
      )}
    >
      <header className="flex items-start gap-2.5 px-3.5 pt-3">
        <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold", AVATAR[it.order] ?? "bg-slate-100 text-slate-600")}>
          {inisial(it.nama)}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={`rj-${it.id}`} className={cn("truncate text-[13px] font-semibold", redup ? "text-slate-700" : "text-slate-900")}>
            {buka ? (
              <Link href={hrefRekam(it)} className="outline-none after:absolute after:inset-0 after:rounded-xl">{it.nama}</Link>
            ) : it.nama}
          </h3>
          <p className="truncate text-[11px] text-slate-500 tabular-nums">
            {it.noRM} · {it.gender} · {it.umur} th
          </p>
        </div>
        <StatusLencana status={it.order} />
      </header>

      <div className="flex flex-wrap items-center gap-1.5 px-3.5 pt-2.5">
        {it.nomorAntrean && <NomorAntrean nomor={it.nomorAntrean} />}
        <PoliChip poli={it.poli} />
        <span className="text-[11px] text-slate-600">{PENJAMIN_CFG[it.penjamin]?.label ?? it.penjamin}</span>
        {it.recall > 0 && (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 tabular-nums">
            <BellRing aria-hidden="true" className="size-3" /> Dipanggil {it.recall + 1}×
          </span>
        )}
      </div>

      <p className={cn("flex-1 px-3.5 pt-2 text-xs line-clamp-2", it.keluhan ? "text-slate-700" : "text-slate-400 italic")}>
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
export function TabelPasienRJ({ rows, now, caption, ...aksi }: AksiProps & { rows: RJItem[]; now: number; caption: string }) {
  return (
    <div role="region" aria-labelledby="tabel-rj-cap" tabIndex={0} className="max-h-[70vh] overflow-auto rounded-xl bg-white shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <table className="w-full border-separate border-spacing-0 text-left text-xs">
        <caption id="tabel-rj-cap" className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-20 bg-slate-50 text-[11px] text-slate-500">
          <tr>
            <th scope="col" className="border-b border-slate-100 px-3 py-2 font-medium">Pasien</th>
            <th scope="col" className="border-b border-slate-100 px-3 py-2 font-medium">Poli</th>
            <th scope="col" className="hidden border-b border-slate-100 px-3 py-2 font-medium @3xl:table-cell">Keluhan</th>
            <th scope="col" className="hidden border-b border-slate-100 px-3 py-2 font-medium @4xl:table-cell">DPJP</th>
            <th scope="col" className="hidden border-b border-slate-100 px-3 py-2 font-medium @5xl:table-cell">Penjamin</th>
            <th scope="col" className="border-b border-slate-100 px-3 py-2 font-medium">Waktu</th>
            <th scope="col" className="border-b border-slate-100 px-3 py-2 text-right font-medium">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((it) => {
            const buka = bisaBukaRekam(it.order);
            return (
              <tr key={it.id} className={cn("relative transition-colors [&>*]:border-b [&>*]:border-slate-100 last:[&>*]:border-0", buka && "has-[a:hover]:bg-slate-50 has-[a:focus-visible]:bg-sky-50/60")}>
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  <div className="flex items-center gap-2">
                    {buka ? (
                      <Link href={hrefRekam(it)} className="truncate font-semibold text-slate-900 outline-none after:absolute after:inset-0">{it.nama}</Link>
                    ) : (
                      <span className="truncate font-semibold text-slate-900">{it.nama}</span>
                    )}
                    <StatusLencana status={it.order} />
                  </div>
                  <p className="text-[11px] text-slate-500 tabular-nums">{it.noRM} · {it.gender} · {it.umur} th</p>
                </th>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {it.nomorAntrean && <NomorAntrean nomor={it.nomorAntrean} />}
                    <PoliChip poli={it.poli} />
                  </div>
                </td>
                <td className="hidden max-w-64 px-3 py-2 @3xl:table-cell">
                  <p className={cn("truncate", it.keluhan ? "text-slate-700" : "text-slate-400 italic")}>{it.keluhan || "Belum diisi"}</p>
                </td>
                <td className="hidden max-w-48 truncate px-3 py-2 text-slate-700 @4xl:table-cell">{it.dokter ?? "—"}</td>
                <td className="hidden px-3 py-2 text-slate-700 @5xl:table-cell">{PENJAMIN_CFG[it.penjamin]?.label ?? it.penjamin}</td>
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
