import { useId } from "react";
import { DOT } from "@/components/bpjs/shared/badge";
import { TASK_LABEL, urutanTask } from "@/lib/antrean/aturan/task";
import { keadaanTask, perluKirimUlang } from "@/lib/antrean/monitoring/monitoring";
import type { TaskDTO } from "@/lib/schemas/antrean/antrean";
import type { JenisPasien, TaskId } from "@/lib/schemas/antrean/nilai";
import { cn } from "@/lib/ui/utils";
import { KIRIM, KirimBadge } from "../shared/kirimUi";
import { fmtJam } from "./boardShared";

export function RiwayatTask({ jenisPasien, tasks }: { jenisPasien: JenisPasien; tasks: TaskDTO[] }) {
  const id = useId();
  const tercatat = new Map(tasks.map((t) => [t.taskid, t]));
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="text-xs font-semibold">
        Task Antrol BPJS
      </h3>
      <ol className="flex flex-col rounded-xl bg-slate-50 p-3">
        {urutanTask(jenisPasien, tasks).map((taskid) => (
          <Task key={taskid} taskid={taskid} task={tercatat.get(taskid)} />
        ))}
      </ol>
    </section>
  );
}

function Task({ taskid, task }: { taskid: TaskId; task: TaskDTO | undefined }) {
  return (
    <li className="relative flex items-start gap-3 pb-3 last:pb-0 before:absolute before:top-3.5 before:bottom-0 before:left-[4.5px] before:w-px before:bg-slate-200 last:before:hidden">
      <span
        aria-hidden="true"
        className={cn(
          "relative mt-1 size-2.5 shrink-0 rounded-full ring-2 ring-slate-50",
          task ? DOT[KIRIM[keadaanTask(task)].nada] : "bg-slate-300",
        )}
      />
      <div className="min-w-0 flex-1">
        <p className={cn("text-xs", task ? "font-medium" : "text-muted-foreground")}>
          <span className="tabular-nums">Task {taskid}</span> · {TASK_LABEL[taskid]}
        </p>
        <p className="text-[11px] text-muted-foreground tabular-nums">{task ? fmtJam(task.waktu) : "Belum terjadi"}</p>
        {task?.galat && (
          <p className={cn("text-[11px]", perluKirimUlang(task) ? "text-rose-800" : "text-amber-800")}>{task.galat}</p>
        )}
      </div>
      {task && <KirimBadge task={task} />}
    </li>
  );
}
