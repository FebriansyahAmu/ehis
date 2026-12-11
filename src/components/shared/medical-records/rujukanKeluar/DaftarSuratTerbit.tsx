"use client";

// Surat rujukan yang sudah terbit untuk kunjungan ini (terbaru dulu): No. Rujukan (salin), tujuan,
// tanggal, status masa berlaku, Cetak, Batalkan. Surat terbaru dibuka; yang lain bisa dibuka satu-satu.

import { useState } from "react";
import { Ban, Check, ChevronDown, Copy, FileCheck2, Printer } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { RujukanEksternalDTO } from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { cn } from "@/lib/ui/utils";
import { JNS_PELAYANAN, TIPE_RUJUKAN, fmtTgl, statusBerlaku } from "./rujukanKeluarShared";

const SENTUH = "relative pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2";

const NADA_STATUS = {
  ok: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  segera: "bg-amber-50 text-amber-800 ring-amber-200",
  lewat: "bg-rose-50 text-rose-800 ring-rose-200",
} as const;

function NomorSalin({ nomor }: { nomor: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(nomor);
          setOk(true);
          window.setTimeout(() => setOk(false), 1500);
        } catch {
          /* clipboard ditolak — abaikan */
        }
      }}
      aria-label={`Salin nomor ${nomor}`}
      className={cn("h-5 gap-1 px-1 text-[12px] font-semibold tabular-nums text-slate-900", SENTUH)}
    >
      {nomor}
      {ok ? <Check aria-hidden className="text-emerald-600" /> : <Copy aria-hidden className="text-slate-400" />}
    </Button>
  );
}

function Surat({ r, hariIni, onCetak, onBatal, terkunci }: {
  r: RujukanEksternalDTO; hariIni: string; onCetak: () => void; onBatal: () => void; terkunci?: boolean;
}) {
  const d = r.detail;
  const st = statusBerlaku(d.tglBerlakuKunjungan, hariIni);
  const jkn = (d.jenis ?? "jkn") === "jkn";
  return (
    <div className="flex flex-col gap-2 rounded-md bg-white p-2.5 ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <NomorSalin nomor={r.nomor} />
        <span className={cn("rounded px-1.5 py-px text-[10px] font-medium ring-1", jkn ? "bg-sky-50 text-sky-800 ring-sky-200" : "bg-slate-100 text-slate-700 ring-slate-200")}>
          {jkn ? "V-Claim" : "Surat RS"}
        </span>
        <span className={cn("rounded px-1.5 py-px text-[10px] font-medium ring-1", NADA_STATUS[st.nada])}>{st.label}</span>
        <div className="ml-auto flex items-center gap-1">
          <Button type="button" variant="outline" size="xs" onClick={onCetak} className={SENTUH}>
            <Printer aria-hidden /> Cetak
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onBatal}
            disabled={terkunci}
            className={cn("text-rose-700 hover:bg-rose-50 hover:text-rose-800", SENTUH)}
          >
            <Ban aria-hidden /> Batalkan
          </Button>
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-0.5 text-[11px] @lg:grid-cols-2">
        <div className="flex min-w-0 gap-1.5"><dt className="shrink-0 text-slate-500">Tujuan</dt><dd className="min-w-0 truncate font-medium text-slate-800">{d.tujuanRujukan.nama}{d.poliTujuan.nama ? ` · ${d.poliTujuan.nama}` : ""}</dd></div>
        <div className="flex min-w-0 gap-1.5"><dt className="shrink-0 text-slate-500">Jenis</dt><dd className="text-slate-800">{TIPE_RUJUKAN.find((t) => t.v === d.tipeRujukan)?.label} · {JNS_PELAYANAN.find((p) => p.v === d.jnsPelayanan)?.label}</dd></div>
        <div className="flex min-w-0 gap-1.5"><dt className="shrink-0 text-slate-500">Diagnosa</dt><dd className="min-w-0 truncate text-slate-800"><span className="tabular-nums">{d.diagnosa.kode}</span> · {d.diagnosa.nama}</dd></div>
        <div className="flex min-w-0 gap-1.5"><dt className="shrink-0 text-slate-500">Tanggal</dt><dd className="text-slate-800">{fmtTgl(d.tglRujukan)} → rencana {fmtTgl(d.tglRencanaKunjungan)}</dd></div>
      </dl>
      <p className="text-[10.5px] text-slate-500">Diterbitkan {r.pencatat}</p>
    </div>
  );
}

export function DaftarSuratTerbit({ items, hariIni, onCetak, onBatal, terkunci }: {
  items: RujukanEksternalDTO[];
  hariIni: string;
  onCetak: (r: RujukanEksternalDTO) => void;
  onBatal: (r: RujukanEksternalDTO) => void;
  terkunci?: boolean;
}) {
  if (items.length === 0) return null;
  const [terbaru, ...lain] = items;
  return (
    <Card className="gap-2 border-emerald-200 bg-emerald-50/40 py-3">
      <CardHeader className="px-4">
        <CardTitle className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
          <FileCheck2 aria-hidden className="size-3.5 text-emerald-700" />
          Surat rujukan sudah terbit
          <span className="font-normal tabular-nums text-emerald-800">({items.length})</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 px-3">
        <Surat r={terbaru} hariIni={hariIni} onCetak={() => onCetak(terbaru)} onBatal={() => onBatal(terbaru)} terkunci={terkunci} />
        {lain.length > 0 && (
          <Collapsible>
            <CollapsibleTrigger className="group flex items-center gap-1 rounded-sm px-1 text-[11px] font-medium text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
              <ChevronDown aria-hidden className="size-3.5 transition-transform group-data-[state=open]:rotate-180" />
              {lain.length} surat sebelumnya
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 flex flex-col gap-2">
              {lain.map((r) => (
                <Surat key={r.id} r={r} hariIni={hariIni} onCetak={() => onCetak(r)} onBatal={() => onBatal(r)} terkunci={terkunci} />
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>
    </Card>
  );
}
