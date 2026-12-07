"use client";

// Dokumen yang bisa ditarik dari rekam medis EHIS / E-Klaim untuk klaim ini (C-A26). Satu baris per jenis:
// status (Belum ditarik · Sudah ditarik vN · Berubah di RME · Belum siap · Tidak ada) + aksi Tarik / Tarik ulang / Lihat.
// Penanda status = ikon + teks (bukan warna saja). Dokumen wajib diberi label "Wajib".
// Komponen shadcn: Button · Spinner.

import { AlertTriangle, CheckCircle2, CircleDashed, Clock3, DownloadCloud, Eye, MinusCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { BerkasDTO, JenisTarik, SumberDokumenDTO } from "@/lib/schemas/eklaim/berkas";
import { cn } from "@/lib/ui/utils";
import { waktuRelatif } from "../../shared/klaimLabel";
import { JENIS_INFO } from "./berkasLabel";

type Keadaan = "belum" | "ditarik" | "berubah" | "belum_siap" | "tidak_ada";

const KEADAAN: Record<Keadaan, { label: string; Ikon: typeof CheckCircle2; nada: string; ikon: string }> = {
  ditarik: { label: "Sudah ditarik", Ikon: CheckCircle2, nada: "bg-emerald-50 text-emerald-800", ikon: "text-emerald-600" },
  berubah: { label: "Berubah di RME", Ikon: AlertTriangle, nada: "bg-amber-50 text-amber-900", ikon: "text-amber-600" },
  belum: { label: "Belum ditarik", Ikon: CircleDashed, nada: "bg-teal-50 text-teal-800", ikon: "text-teal-600" },
  belum_siap: { label: "Belum siap", Ikon: Clock3, nada: "bg-slate-100 text-slate-700", ikon: "text-slate-500" },
  tidak_ada: { label: "Tidak ada", Ikon: MinusCircle, nada: "bg-slate-50 text-slate-500", ikon: "text-slate-400" },
};

export function keadaanSumber(s: SumberDokumenDTO): Keadaan {
  if (s.berkasId) return s.berubah ? "berubah" : "ditarik";
  if (s.status === "tersedia") return "belum";
  return s.status;
}

export default function SumberRme({
  sumber,
  berkas,
  izinTarik,
  proses,
  onTarik,
  onLihat,
}: {
  sumber: SumberDokumenDTO[];
  berkas: BerkasDTO[];
  izinTarik: boolean;
  /** Jenis yang sedang ditarik (atau "semua"). */
  proses: JenisTarik | "semua" | null;
  onTarik: (jenis: JenisTarik) => void;
  onLihat: (b: BerkasDTO) => void;
}) {
  const kini = Date.now();
  return (
    <ul className="grid gap-2 @2xl:grid-cols-2">
      {sumber.map((s) => {
        const info = JENIS_INFO[s.jenis];
        const k = keadaanSumber(s);
        const ks = KEADAAN[k];
        const b = s.berkasId ? berkas.find((x) => x.id === s.berkasId) : undefined;
        const bisaTarik = izinTarik && s.status === "tersedia" && (k === "belum" || k === "berubah" || k === "ditarik");
        const sibuk = proses === s.jenis || (proses === "semua" && (k === "belum" || k === "berubah"));
        const redup = k === "tidak_ada";
        return (
          <li
            key={s.jenis}
            className={cn(
              "flex min-w-0 items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors",
              k === "berubah" ? "border-amber-200 bg-amber-50/40" : k === "belum" && s.wajib ? "border-teal-200 bg-white" : "border-slate-200 bg-white",
              redup && "bg-slate-50/60",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                redup ? "bg-slate-100 text-slate-400" : "bg-teal-50 text-teal-700",
              )}
            >
              <info.Ikon className="size-4" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className={cn("text-xs font-semibold", redup && "text-muted-foreground")}>{info.label}</p>
                {s.wajib && <span className="rounded bg-slate-900/5 px-1 text-[10px] font-medium text-slate-700">Wajib</span>}
                <span className={cn("inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[10px] font-medium", ks.nada)}>
                  <ks.Ikon aria-hidden="true" className={cn("size-3", ks.ikon)} />
                  {ks.label}
                  {b && k !== "berubah" && b.versi > 1 && <span className="tabular-nums">· v{b.versi}</span>}
                </span>
              </div>
              <p className={cn("text-[11px] leading-snug", k === "berubah" ? "text-amber-900" : "text-muted-foreground")}>
                {k === "berubah" ? "Rekam medis berubah sesudah ditarik — tarik ulang agar berkas memuat data terbaru." : s.ringkas}
              </p>
              {b && (
                <p className="text-[10px] text-muted-foreground">
                  Ditarik {waktuRelatif(b.diperbaruiAt, kini)} oleh {b.diperbaruiOleh ?? b.dibuatOleh}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1 self-center">
              {b && (
                <Button type="button" size="xs" variant="ghost" onClick={() => onLihat(b)} aria-label={`Lihat ${info.label}`}>
                  <Eye aria-hidden="true" />
                  <span className="hidden @md:inline">Lihat</span>
                </Button>
              )}
              {bisaTarik && (
                <Button
                  type="button"
                  size="xs"
                  variant={k === "ditarik" ? "ghost" : "outline"}
                  onClick={() => onTarik(s.jenis)}
                  aria-disabled={proses !== null || undefined}
                  aria-label={`${k === "belum" ? "Tarik" : "Tarik ulang"} ${info.label}`}
                  className={cn(
                    "aria-disabled:opacity-60",
                    k === "berubah" && "border-amber-300 bg-white text-amber-900 hover:bg-amber-50",
                    k === "belum" && "border-teal-300 bg-white text-teal-800 hover:bg-teal-50",
                  )}
                >
                  {sibuk ? <Spinner className="size-3" aria-hidden="true" /> : k === "belum" ? <DownloadCloud aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
                  {k === "belum" ? "Tarik" : "Tarik ulang"}
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
