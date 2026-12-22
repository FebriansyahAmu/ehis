"use client";

// Daftar antrean Monitoring: satu baris = satu tombol (buka rincian) dengan jejak task 1–7.
// Bulatan: angka task + warna status kirim; belum terjadi = garis putus-putus.

import { ChevronRight } from "lucide-react";
import { jumlahKirim, keadaanKirim, urutanTask } from "@/lib/antrean/monitorTask";
import { namaAntrean, tujuanAntrean } from "@/lib/antrean/tampil";
import type { AntreanRecord, KirimStatus, TaskId } from "@/lib/antrean/types";
import { cn } from "@/lib/ui/utils";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { StatusBadge, fmtJam } from "../board/boardShared";
import { KIRIM_META, ketTanpaTask } from "./monitoringShared";

function keterangan(rec: AntreanRecord, seq: TaskId[]): string {
  const per = (s: KirimStatus) => rec.tasks.filter((t) => t.kirim === s).map((t) => t.taskid);
  const belum = seq.filter((id) => !rec.tasks.some((t) => t.taskid === id));
  const bagian = (["terkirim", "pending", "gagal"] as const).map((s) => [KIRIM_META[s].label, per(s)] as const);
  return [...bagian, [ketTanpaTask(rec.status), belum] as const]
    .filter(([, ids]) => ids.length > 0)
    .map(([nama, ids]) => `${nama}: task ${ids.join(", ")}`)
    .join(". ");
}

export function JejakTask({ rec }: { rec: AntreanRecord }) {
  const seq = urutanTask(rec);
  return (
    <span role="img" aria-label={keterangan(rec, seq)} className="flex items-center">
      {seq.map((id, i) => {
        const task = rec.tasks.find((t) => t.taskid === id);
        return (
          <span key={id} className="flex items-center">
            {i > 0 && <span className={cn("h-0.5 w-2 @3xl:w-3", task ? "bg-slate-300" : "bg-slate-200")} />}
            <span
              className={cn(
                "flex size-5 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
                id === 99 && "w-7",
                task ? KIRIM_META[task.kirim].bulat : "border border-dashed border-slate-400 text-slate-500",
              )}
            >
              {id}
            </span>
          </span>
        );
      })}
    </span>
  );
}

function PenandaKirim({ rec }: { rec: AntreanRecord }) {
  const keadaan = keadaanKirim(rec.tasks);
  const n = jumlahKirim(rec.tasks);
  if (keadaan === "gagal") return <BadgeNada tone="rose">{n.gagal} gagal</BadgeNada>;
  if (keadaan === "pending") return <BadgeNada tone="amber">{n.pending} antre kirim</BadgeNada>;
  return null;
}

export function DaftarMonitor({ rows, terpilih, onPilih }: { rows: AntreanRecord[]; terpilih: string | null; onPilih: (kode: string) => void }) {
  return (
    <ul className="@container flex flex-col gap-0.5 px-2">
      {rows.map((rec) => {
        const akhir = rec.tasks.reduce<number | null>((m, t) => (m === null || t.waktu > m ? t.waktu : m), null);
        const aktif = rec.kodebooking === terpilih;
        return (
          <li key={rec.kodebooking}>
            <button
              type="button"
              aria-current={aktif || undefined}
              onClick={() => onPilih(rec.kodebooking)}
              className={cn(
                "flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2.5 py-2.5 text-left transition-colors outline-none @3xl:flex-nowrap",
                "hover:bg-slate-50 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                aktif && "bg-emerald-50/70 hover:bg-emerald-50",
              )}
            >
              <span className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                <span className="min-w-14 shrink-0 text-sm font-semibold tabular-nums">{rec.nomorAntrean}</span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium">{namaAntrean(rec)}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {tujuanAntrean(rec)}
                  </span>
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 @3xl:w-60 @3xl:justify-end">
                <PenandaKirim rec={rec} />
                <StatusBadge status={rec.status} />
              </span>
              <span className="flex shrink-0 items-center gap-3 @3xl:w-72 @3xl:justify-between">
                <JejakTask rec={rec} />
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                  {akhir !== null && (
                    <>
                      <span className="sr-only">Task terakhir </span>
                      {fmtJam(akhir)}
                    </>
                  )}
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
