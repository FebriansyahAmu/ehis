"use client";

// Pratinjau ringkas Surat Rencana Kontrol — ikut berubah saat form diisi (tanggal, poli, dokter)
// + meter kelengkapan isian wajib. Bukan cetakan; cetak penuh lewat CetakSuratKontrolDialog.

import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { selisihHari } from "@/lib/sep/pulangSep";
import { fmtTgl } from "../suratKontrolUi";

export default function PratinjauSurat({
  tanggal, tglPulang, poliNama, dokterNama, pasien, noRm, noSep, bpjs, noSurat, terisi, total,
}: {
  tanggal: string;
  tglPulang: string;
  poliNama: string | null;
  dokterNama: string | null;
  pasien: string;
  noRm: string;
  noSep: string | null;
  bpjs: boolean;
  /** No. surat yang sudah ada (mode ubah). */
  noSurat: string | null;
  terisi: number;
  total: number;
}) {
  const [, , d] = tanggal ? tanggal.split("-") : [];
  const hPlus = tanggal ? selisihHari(tglPulang, tanggal) : null;
  const lengkap = terisi === total;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-dashed border-slate-200 bg-slate-50 px-3 py-2">
        <p className="text-[11px] font-semibold text-slate-700">Surat Rencana Kontrol</p>
        <p className="truncate text-[10px] text-slate-500 tabular-nums">
          {noSurat ?? (bpjs ? "No. dari V-Claim saat terbit" : "No. internal saat terbit")}
        </p>
      </div>

      <div className="flex gap-3 px-3 py-3">
        <div key={tanggal || "kosong"} aria-hidden="true" className={cn(
          "flex w-14 shrink-0 flex-col items-center justify-center rounded-lg py-1.5 ring-1 animate-in fade-in-0 zoom-in-95 duration-200 motion-reduce:animate-none",
          tanggal ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-50 text-slate-400 ring-slate-200",
        )}>
          {tanggal ? (
            <>
              <span className="text-[10px]">{fmtTgl(tanggal, { month: "short" })}</span>
              <span className="text-xl leading-none font-semibold tabular-nums">{Number(d)}</span>
              <span className="text-[10px]">{fmtTgl(tanggal, { weekday: "short" })}</span>
            </>
          ) : <CalendarDays className="size-5" />}
        </div>
        <div className="grid min-w-0 content-center gap-0.5 text-xs">
          <p className="text-[10px] text-slate-500">Kepada Yth.</p>
          <p className={cn("truncate font-semibold", dokterNama ? "text-slate-800" : "text-slate-400")}>{dokterNama ?? "Dokter belum dipilih"}</p>
          <p className={cn("truncate", poliNama ? "text-slate-600" : "text-slate-400")}>{poliNama ?? "Poli belum dipilih"}</p>
        </div>
      </div>

      <dl className="grid gap-1 border-t border-slate-100 px-3 py-2 text-[11px]">
        <div className="flex justify-between gap-2"><dt className="text-slate-500">Pasien</dt><dd className="truncate font-medium text-slate-800">{pasien}</dd></div>
        <div className="flex justify-between gap-2"><dt className="text-slate-500">No. RM</dt><dd className="font-medium text-slate-800 tabular-nums">{noRm}</dd></div>
        {bpjs && <div className="flex justify-between gap-2"><dt className="text-slate-500">No. SEP</dt><dd className="font-medium text-slate-800 tabular-nums">{noSep || "—"}</dd></div>}
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">Rencana kontrol</dt>
          <dd className="font-medium text-slate-800">{tanggal ? `${fmtTgl(tanggal, { day: "numeric", month: "short", year: "numeric" })}${hPlus ? ` · H+${hPlus}` : ""}` : "—"}</dd>
        </div>
      </dl>

      <div className="border-t border-slate-100 px-3 py-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className={lengkap ? "font-medium text-emerald-700" : "text-slate-500"}>{lengkap ? "Siap diterbitkan" : "Kelengkapan isian wajib"}</span>
          <span className="text-slate-500 tabular-nums">{terisi}/{total}</span>
        </div>
        <div aria-hidden="true" className="mt-1.5 flex gap-1">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors duration-300", i < terisi ? "bg-emerald-500" : "bg-slate-200")} />
          ))}
        </div>
      </div>
    </div>
  );
}
