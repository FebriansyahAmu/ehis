"use client";

// Riwayat formulir persetujuan/penolakan per kunjungan — kartu ringkas + Lihat & cetak + Hapus
// (entered-in-error, izin clinical.consent:delete). Data dipegang orkestrator (badge tab + muat ulang).

import { CircleCheck, CircleX, FileText, Loader2, PenLine, Printer, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import type { InformedConsentDTO } from "@/lib/api/informedConsent/informedConsent";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "./icUi";

function fmtWaktu(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function RiwayatIC({ persisted, rows, memuat, galat, onMuatUlang, onCetak, cetakId, onHapus, bisaHapus, onBuat }: {
  persisted: boolean;
  rows: InformedConsentDTO[];
  memuat: boolean;
  galat: string | null;
  onMuatUlang: () => void;
  onCetak: (row: InformedConsentDTO) => void;
  cetakId: string | null;
  onHapus: (row: InformedConsentDTO) => void;
  bisaHapus: boolean;
  onBuat: () => void;
}) {
  if (!persisted) {
    return (
      <p className="rounded-xl bg-amber-50 px-4 py-3 text-[12px] leading-snug text-amber-800 ring-1 ring-amber-200">
        <strong className="font-semibold">Pasien contoh.</strong> Riwayat hanya tersedia untuk kunjungan nyata yang tersimpan di database.
      </p>
    );
  }
  if (galat) return <GalatSederhana judul="Riwayat gagal dimuat" pesan={galat} onUlang={onMuatUlang} />;
  if (memuat && !rows.length) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true" aria-label="Memuat riwayat">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
      </div>
    );
  }
  if (!rows.length) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl bg-white px-4 py-10 text-center ring-1 ring-slate-200">
        <FileText aria-hidden className="size-6 text-slate-300" />
        <p className="text-[12.5px] font-medium text-slate-700">Belum ada formulir persetujuan</p>
        <p className="text-[11px] text-slate-500">Formulir yang disimpan untuk kunjungan ini tampil di sini.</p>
        <Button type="button" size="xs" variant="outline" onClick={onBuat}>Buat formulir</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] text-slate-600"><span className="font-medium tabular-nums text-slate-900">{rows.length}</span> formulir</p>
        <Button type="button" size="xs" variant="ghost" onClick={onMuatUlang} disabled={memuat} className={SENTUH}>
          <RefreshCw aria-hidden className={memuat ? "animate-spin" : undefined} /> Muat ulang
        </Button>
      </div>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => {
          const setuju = r.keputusan === "setuju";
          return (
            <li key={r.id} className="flex flex-col gap-2 rounded-xl bg-white px-3.5 py-3 shadow-xs ring-1 ring-slate-200 @xl:flex-row @xl:items-center">
              <span aria-hidden className={cn("hidden size-8 shrink-0 items-center justify-center rounded-lg @xl:flex", setuju ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>
                {setuju ? <CircleCheck className="size-4" /> : <CircleX className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-[12.5px] font-medium text-slate-900">{r.tindakanNama}</p>
                  <span className={cn("rounded px-1.5 py-0.5 text-[10.5px] font-medium", setuju ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800")}>
                    {setuju ? "Setuju" : "Menolak"}
                  </span>
                  {r.hasSignature ? (
                    <span className="inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 text-[10.5px] text-sky-800">
                      <PenLine aria-hidden className="size-2.5" /> TTD di layar
                    </span>
                  ) : (
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10.5px] text-amber-800">TTD di cetakan</span>
                  )}
                  {r.format === 1 && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] text-slate-600">Format lama</span>}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  <span className="tabular-nums">{r.noFormulir}</span> · {fmtWaktu(r.waktuPersetujuan)} · {r.namaDokter}
                  {" · "}{r.penandaNama} ({r.penandaHubungan})
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button type="button" size="xs" variant="outline" className={SENTUH} onClick={() => onCetak(r)} disabled={cetakId === r.id}>
                  {cetakId === r.id ? <Loader2 aria-hidden className="animate-spin" /> : <Printer aria-hidden />}
                  Lihat & cetak
                  <span className="sr-only"> {r.noFormulir}</span>
                </Button>
                {bisaHapus && (
                  <Button
                    type="button" size="icon-xs" variant="ghost"
                    className={cn(SENTUH, "text-red-700 hover:bg-red-50 hover:text-red-800")}
                    aria-label={`Hapus ${r.noFormulir}`}
                    onClick={() => onHapus(r)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
