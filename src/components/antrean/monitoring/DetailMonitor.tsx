"use client";

// Rincian satu antrean: identitas booking + garis waktu task (jam, jeda dari task sebelumnya,
// status kirim, galat) dengan kirim ulang dan koreksi waktu per task. Dipakai di panel samping
// (layar lebar) dan di Sheet (layar sempit).

import { Pencil, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/bpjs/shared/CopyButton";
import { jumlahKirim, siapLapor, urutanTask } from "@/lib/antrean/monitorTask";
import { tujuanAntrean } from "@/lib/antrean/tampil";
import { TASK_LABEL, type AntreanRecord, type TaskId, type TaskLog } from "@/lib/antrean/types";
import { cn } from "@/lib/ui/utils";
import { BayarBadge, JenisBadge, SUMBER_LABEL, StatusBadge } from "../board/boardShared";
import { SENTUH, TOMBOL_UTAMA } from "../shared/antreanUi";
import { KIRIM_META, KirimBadge, fmtJamDetik, fmtLama, ketTanpaTask } from "./monitoringShared";

export interface AksiTask {
  onKirimUlang: (rec: AntreanRecord, taskid: TaskId) => void;
  onKirimSemua: (rec: AntreanRecord) => void;
  onKoreksi: (rec: AntreanRecord, task: TaskLog) => void;
}

export function DetailMonitor({ rec, aksi }: { rec: AntreanRecord; aksi: AksiTask }) {
  const n = jumlahKirim(rec.tasks);
  const belum = n.gagal + n.pending;
  const siap = siapLapor(rec);
  // Pasangkan tiap task dengan waktu task terakhir sebelum dia (untuk menampilkan jeda).
  const baris = urutanTask(rec).map((id, i, seq) => {
    const cari = (x: TaskId) => rec.tasks.find((t) => t.taskid === x);
    const sebelum = seq.slice(0, i).map(cari).findLast((t) => t !== undefined);
    return { id, task: cari(id), sebelum };
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1">
        <StatusBadge status={rec.status} />
        <JenisBadge jenis={rec.jenisPasien} />
        <BayarBadge caraBayar={rec.caraBayar} />
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted-foreground">Kode booking</dt>
        <dd className="flex min-w-0 items-center gap-0.5 font-medium tabular-nums">
          <span className="truncate">{rec.kodebooking}</span>
          <CopyButton value={rec.kodebooking} label="kode booking" />
        </dd>
        <dt className="text-muted-foreground">Tujuan</dt>
        <dd className="min-w-0">
          {tujuanAntrean(rec)}
        </dd>
        <dt className="text-muted-foreground">Sumber</dt>
        <dd>{SUMBER_LABEL[rec.sumber]}</dd>
      </dl>

      {belum > 0 && !siap && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs/relaxed text-amber-950">
          Pasien baru, polinya dipilih di loket. {belum} task terkirim sendiri sesudah poli dan dokter diisi, dengan jam kejadian aslinya.
        </p>
      )}
      {belum > 0 && siap && (
        <Button size="xs" className={cn("self-start", SENTUH, TOMBOL_UTAMA)} onClick={() => aksi.onKirimSemua(rec)}>
          <RotateCw aria-hidden="true" />
          Kirim {belum} task yang belum diterima
        </Button>
      )}

      <ol aria-label="Garis waktu task" className="flex flex-col">
        {baris.map(({ id, task, sebelum }, i) => {
          const akhir = i === baris.length - 1;
          return (
            <li key={id} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2.5">
              <span aria-hidden="true" className="flex flex-col items-center">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                    id === 99 && "w-7",
                    task ? KIRIM_META[task.kirim].bulat : "border border-dashed border-slate-400 text-slate-500",
                  )}
                >
                  {id}
                </span>
                {!akhir && <span className="my-0.5 min-h-3 w-px flex-1 bg-slate-200" />}
              </span>
              <div className={cn("min-w-0 pt-0.5", !akhir && "pb-3.5")}>
                <p className={cn("text-xs font-medium", !task && "text-muted-foreground")}>
                  <span className="sr-only">Task {id}: </span>
                  {TASK_LABEL[id]}
                </p>
                {task ? (
                  <>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
                      <time dateTime={new Date(task.waktu).toISOString()} className="text-xs font-semibold text-foreground">
                        {fmtJamDetik(task.waktu)}
                      </time>
                      {sebelum && (
                        <span>
                          {fmtLama(task.waktu - sebelum.waktu)} sesudah task {sebelum.taskid}
                        </span>
                      )}
                      <KirimBadge status={task.kirim} />
                      {task.attempts > 1 && <span>{task.attempts} kali dicoba</span>}
                    </div>
                    {task.error && <p className="mt-1 rounded-md bg-rose-50 px-2 py-1 text-[11px]/relaxed text-rose-900">{task.error}</p>}
                    <div className="mt-1 -ml-1.5 flex flex-wrap gap-1">
                      {siap && task.kirim !== "terkirim" && (
                        <Button variant="ghost" size="xs" className={cn(SENTUH, "text-emerald-800")} onClick={() => aksi.onKirimUlang(rec, id)}>
                          <RotateCw aria-hidden="true" />
                          Kirim ulang<span className="sr-only"> task {id}</span>
                        </Button>
                      )}
                      <Button variant="ghost" size="xs" className={cn(SENTUH, "text-muted-foreground")} onClick={() => aksi.onKoreksi(rec, task)}>
                        <Pencil aria-hidden="true" />
                        Koreksi waktu<span className="sr-only"> task {id}</span>
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{ketTanpaTask(rec.status)}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
