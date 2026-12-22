import { useId } from "react";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { DOT } from "@/components/bpjs/shared/badge";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { TASK_LABEL, TASK_SEQUENCE } from "@/lib/antrean/types";
import type { TaskDTO } from "@/lib/schemas/antrean/antrean";
import { TASK_GUGUR, type JenisPasien, type KirimTask, type TaskId } from "@/lib/schemas/antrean/nilai";
import { cn } from "@/lib/ui/utils";
import { fmtJam } from "./boardShared";

const KIRIM: Record<KirimTask, { label: string; tone: BadgeTone }> = {
  menunggu: { label: "Antre kirim", tone: "amber" },
  diproses: { label: "Sedang dikirim", tone: "amber" },
  terkirim: { label: "Terkirim", tone: "emerald" },
  gagal: { label: "Gagal kirim", tone: "rose" },
  tertahan: { label: "Menunggu poli dan dokter", tone: "slate" },
  dilewati: { label: "Tidak dikirim", tone: "slate" },
};

export function RiwayatTask({ jenisPasien, tasks }: { jenisPasien: JenisPasien; tasks: TaskDTO[] }) {
  const id = useId();
  const tercatat = new Map(tasks.map((t) => [t.taskid, t]));
  const urutan: TaskId[] = [...TASK_SEQUENCE[jenisPasien], ...(tercatat.has(TASK_GUGUR) ? [TASK_GUGUR] : [])];
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="text-xs font-semibold">
        Task Antrol BPJS
      </h3>
      <ol className="flex flex-col rounded-xl bg-slate-50 p-3">
        {urutan.map((taskid) => (
          <Task key={taskid} taskid={taskid} task={tercatat.get(taskid)} />
        ))}
      </ol>
    </section>
  );
}

function Task({ taskid, task }: { taskid: TaskId; task: TaskDTO | undefined }) {
  const kirim = task && KIRIM[task.kirim];
  return (
    <li className="relative flex items-start gap-3 pb-3 last:pb-0 before:absolute before:top-3.5 before:bottom-0 before:left-[4.5px] before:w-px before:bg-slate-200 last:before:hidden">
      <span
        aria-hidden="true"
        className={cn("relative mt-1 size-2.5 shrink-0 rounded-full ring-2 ring-slate-50", kirim ? DOT[kirim.tone] : "bg-slate-300")}
      />
      <div className="min-w-0 flex-1">
        <p className={cn("text-xs", task ? "font-medium" : "text-muted-foreground")}>
          <span className="tabular-nums">Task {taskid}</span> · {TASK_LABEL[taskid]}
        </p>
        <p className="text-[11px] text-muted-foreground tabular-nums">{task ? fmtJam(task.waktu) : "Belum terjadi"}</p>
        {task?.galat && <p className="text-[11px] text-rose-800">{task.galat}</p>}
      </div>
      {kirim && <BadgeNada tone={kirim.tone}>{kirim.label}</BadgeNada>}
    </li>
  );
}
