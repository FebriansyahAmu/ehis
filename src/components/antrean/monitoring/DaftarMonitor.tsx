import { ChevronRight } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { urutanTask } from "@/lib/antrean/aturan/task";
import {
  KEADAAN_TASK,
  jumlahKirim,
  keadaanKirim,
  keadaanTask,
  sebabTertahan,
} from "@/lib/antrean/monitoring/monitoring";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { namaPasien, tujuanAntrean } from "@/lib/antrean/papan/papan";
import type { AntreanDTO, TaskDTO } from "@/lib/schemas/antrean/antrean";
import { TASK_GUGUR, type TaskId } from "@/lib/schemas/antrean/nilai";
import { cn } from "@/lib/ui/utils";
import { StatusBadge, fmtJam } from "../board/boardShared";
import { KIRIM } from "../shared/kirimUi";
import { ketTanpaTask } from "./monitoringShared";

function ketJejak({ status, tasks }: AntreanDTO, urutan: readonly TaskId[]): string {
  const tercatat = KEADAAN_TASK.map((k) => ({
    label: KIRIM[k].label,
    ids: tasks.filter((t) => keadaanTask(t) === k).map((t) => t.taskid),
  }));
  const belum = urutan.filter((id) => !tasks.some((t) => t.taskid === id));
  return [...tercatat, { label: ketTanpaTask(status), ids: belum }]
    .filter(({ ids }) => ids.length > 0)
    .map(({ label, ids }) => `${label}: task ${ids.join(", ")}`)
    .join(". ");
}

function JejakTask({ antrean }: { antrean: AntreanDTO }) {
  const urutan = urutanTask(antrean.jenisPasien, antrean.tasks);
  return (
    <span role="img" aria-label={ketJejak(antrean, urutan)} className="flex items-center">
      {urutan.map((id, i) => {
        const task = antrean.tasks.find((t) => t.taskid === id);
        return (
          <span key={id} className="flex items-center">
            {i > 0 && <span className={cn("h-0.5 w-2 @3xl:w-3", task ? "bg-slate-300" : "bg-slate-200")} />}
            <BulatTask id={id} task={task} className="size-5 text-[10px]" />
          </span>
        );
      })}
    </span>
  );
}

export function BulatTask({ id, task, className }: { id: TaskId; task: TaskDTO | undefined; className: string }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold tabular-nums",
        className,
        id === TASK_GUGUR && "w-7",
        task ? KIRIM[keadaanTask(task)].bulat : "border border-dashed border-slate-400 text-slate-500",
      )}
    >
      {id}
    </span>
  );
}

function PenandaKirim({ antrean }: { antrean: AntreanDTO }) {
  const { tasks } = antrean;
  const n = jumlahKirim(tasks);
  switch (keadaanKirim(tasks)) {
    case "gagal":
      return <BadgeNada tone="rose">{n.gagal + n.koreksiDitolak} perlu dikirim ulang</BadgeNada>;
    case "antre":
      return <BadgeNada tone="amber">{n.menunggu + n.diproses} antre kirim</BadgeNada>;
    case "tertahan":
      return sebabTertahan(antrean) === "kodePoli" ? (
        <BadgeNada tone="amber">Kode poli BPJS kosong</BadgeNada>
      ) : (
        <BadgeNada tone="slate">{n.tertahan} menunggu poli</BadgeNada>
      );
    default:
      return null;
  }
}

const jamTerakhir = ({ tasks }: Pick<AntreanDTO, "tasks">): string | null =>
  tasks.reduce<string | null>((t, { waktu }) => (t === null || waktu > t ? waktu : t), null);

export function DaftarMonitor({
  daftar,
  terpilih,
  onPilih,
}: {
  daftar: readonly AntreanDTO[];
  terpilih: string | null;
  onPilih: (id: string) => void;
}) {
  return (
    <ul className="@container flex flex-col gap-0.5 px-2">
      {daftar.map((a) => {
        const aktif = a.id === terpilih;
        return (
          <li key={a.id}>
            <button
              type="button"
              aria-current={aktif || undefined}
              onClick={() => onPilih(a.id)}
              className={cn(
                "flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2.5 py-2.5 text-left transition-colors outline-none @3xl:flex-nowrap",
                "hover:bg-slate-50 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                aktif && "bg-emerald-50/70 hover:bg-emerald-50",
              )}
            >
              <span className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                <span className="min-w-14 shrink-0 text-sm font-semibold tabular-nums">{nomorTampil(a)}</span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium">{namaPasien(a)}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{tujuanAntrean(a)}</span>
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 @3xl:w-60 @3xl:justify-end">
                <PenandaKirim antrean={a} />
                <StatusBadge status={a.status} />
              </span>
              <span className="flex shrink-0 items-center gap-3 @3xl:w-72 @3xl:justify-between">
                <JejakTask antrean={a} />
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                  <span className="sr-only">Task terakhir </span>
                  {fmtJam(jamTerakhir(a))}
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
