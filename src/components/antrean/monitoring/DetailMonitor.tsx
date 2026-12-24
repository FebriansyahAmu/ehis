import { Pencil, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/bpjs/shared/CopyButton";
import { TASK_LABEL, urutanTask } from "@/lib/antrean/aturan/task";
import { penahanKirim, perluKirimUlang, sebabTertahan, type SebabTertahan } from "@/lib/antrean/monitoring/monitoring";
import { tujuanAntrean } from "@/lib/antrean/papan/papan";
import type { AntreanDTO, TaskDTO } from "@/lib/schemas/antrean/antrean";
import type { StatusAntrean, TaskId } from "@/lib/schemas/antrean/nilai";
import { cn } from "@/lib/ui/utils";
import { BayarBadge, JenisBadge, SUMBER_LABEL, StatusBadge } from "../board/boardShared";
import { SENTUH, TOMBOL_UTAMA } from "../shared/antreanUi";
import { KirimBadge } from "../shared/kirimUi";
import { BulatTask } from "./DaftarMonitor";
import { fmtJamDetik, fmtLama, ketTanpaTask } from "./monitoringShared";

export interface AksiTask {
  boleh: boolean;
  sibuk: boolean;
  onKirimUlang: (taskIds: string[]) => void;
  onKoreksi: (antreanId: string, taskid: TaskId) => void;
}

const PENJELASAN: Record<SebabTertahan, string> = {
  pendaftaran: "Poli dan dokternya dipilih di loket.",
  kodePoli: "Kode poli BPJS belum diisi di Pengaturan, tab Poli.",
};

export function DetailMonitor({ antrean, aksi }: { antrean: AntreanDTO; aksi: AksiTask }) {
  const { tasks, status } = antrean;
  const perluUlang = tasks.filter(perluKirimUlang);
  const penahan = penahanKirim(tasks);
  const tertahan = sebabTertahan(antrean);
  const urutan = urutanTask(antrean.jenisPasien, tasks);
  const cari = (id: TaskId) => tasks.find((t) => t.taskid === id);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1">
        <StatusBadge status={status} />
        <JenisBadge jenis={antrean.jenisPasien} />
        <BayarBadge caraBayar={antrean.caraBayar} />
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted-foreground">Kode booking</dt>
        <dd className="flex min-w-0 items-center gap-0.5 font-medium tabular-nums">
          <span className="truncate">{antrean.kodebooking}</span>
          <CopyButton value={antrean.kodebooking} label="kode booking" />
        </dd>
        <dt className="text-muted-foreground">Tujuan</dt>
        <dd className="min-w-0">{tujuanAntrean(antrean)}</dd>
        <dt className="text-muted-foreground">Sumber</dt>
        <dd>{SUMBER_LABEL[antrean.sumber]}</dd>
      </dl>

      {tertahan && (
        <p
          className={cn(
            "rounded-lg px-3 py-2 text-xs/relaxed",
            tertahan === "kodePoli" ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700",
          )}
        >
          {PENJELASAN[tertahan]} Sesudah itu task yang tertahan terkirim sendiri dengan jam aslinya.
        </p>
      )}
      {aksi.boleh && perluUlang.length > 1 && (
        <Button
          size="xs"
          aria-disabled={aksi.sibuk}
          className={cn("self-start", SENTUH, TOMBOL_UTAMA)}
          onClick={() => aksi.onKirimUlang(perluUlang.map((t) => t.id))}
        >
          <RotateCw aria-hidden="true" />
          Kirim ulang {perluUlang.length} task
        </Button>
      )}

      <ol aria-label="Garis waktu task" className="flex flex-col">
        {urutan.map((id, i) => (
          <BarisTask
            key={id}
            id={id}
            task={cari(id)}
            sebelum={urutan.slice(0, i).map(cari).findLast((t) => t !== undefined)}
            penahan={penahan}
            status={status}
            akhir={i === urutan.length - 1}
            aksi={aksi}
            onKoreksi={() => aksi.onKoreksi(antrean.id, id)}
          />
        ))}
      </ol>
    </div>
  );
}

interface PropsBaris {
  id: TaskId;
  task: TaskDTO | undefined;
  sebelum: TaskDTO | undefined;
  penahan: TaskId | null;
  status: StatusAntrean;
  akhir: boolean;
  aksi: AksiTask;
  onKoreksi: () => void;
}

function BarisTask({ id, task, akhir, status, ...lain }: PropsBaris) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2.5">
      <span aria-hidden="true" className="flex flex-col items-center">
        <BulatTask id={id} task={task} className="size-6 text-[11px]" />
        {!akhir && <span className="my-0.5 min-h-3 w-px flex-1 bg-slate-200" />}
      </span>
      <div className={cn("min-w-0 pt-0.5", !akhir && "pb-3.5")}>
        <p className={cn("text-xs font-medium", !task && "text-muted-foreground")}>
          <span className="sr-only">Task {id}: </span>
          {TASK_LABEL[id]}
        </p>
        {task ? (
          <IsiTask task={task} {...lain} />
        ) : (
          <p className="mt-0.5 text-[11px] text-muted-foreground">{ketTanpaTask(status)}</p>
        )}
      </div>
    </li>
  );
}

const BISA_DIKOREKSI: readonly TaskDTO["kirim"][] = ["menunggu", "terkirim", "gagal", "tertahan"];

function IsiTask({
  task,
  sebelum,
  penahan,
  aksi,
  onKoreksi,
}: Pick<PropsBaris, "sebelum" | "penahan" | "aksi" | "onKoreksi"> & { task: TaskDTO }) {
  const { taskid, waktu, kirim, galat } = task;
  const perluUlang = perluKirimUlang(task);
  const tertahanOleh = kirim === "menunggu" && penahan !== null && taskid > penahan ? penahan : null;
  return (
    <>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
        <time dateTime={waktu} className="text-xs font-semibold text-foreground">
          {fmtJamDetik(waktu)}
        </time>
        {sebelum && (
          <span>
            {fmtLama(Date.parse(waktu) - Date.parse(sebelum.waktu))} sesudah task {sebelum.taskid}
          </span>
        )}
        <KirimBadge task={task} />
        {task.percobaan > 1 && <span>{task.percobaan} kali dicoba</span>}
      </div>
      {galat && (
        <p
          className={cn(
            "mt-1 rounded-md px-2 py-1 text-[11px]/relaxed",
            perluUlang ? "bg-rose-50 text-rose-900" : "bg-amber-50 text-amber-900",
          )}
        >
          {galat}
        </p>
      )}
      {tertahanOleh !== null && (
        <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">Dikirim sesudah task {tertahanOleh} diterima.</p>
      )}
      {aksi.boleh && BISA_DIKOREKSI.includes(kirim) && (
        <div className="mt-1 -ml-1.5 flex flex-wrap gap-1">
          {perluUlang && (
            <Button
              variant="ghost"
              size="xs"
              aria-disabled={aksi.sibuk}
              className={cn(SENTUH, "text-emerald-800")}
              onClick={() => aksi.onKirimUlang([task.id])}
            >
              <RotateCw aria-hidden="true" />
              Kirim ulang<span className="sr-only"> task {taskid}</span>
            </Button>
          )}
          <Button variant="ghost" size="xs" className={cn(SENTUH, "text-muted-foreground")} onClick={onKoreksi}>
            <Pencil aria-hidden="true" />
            Koreksi waktu<span className="sr-only"> task {taskid}</span>
          </Button>
        </div>
      )}
    </>
  );
}
