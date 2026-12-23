import { TASK_GUGUR, type JenisPasien, type TaskId } from "@/lib/schemas/antrean/nilai";

export const TASK_SEQUENCE: Record<JenisPasien, readonly TaskId[]> = {
  Baru: [1, 2, 3, 4, 5, 6, 7],
  Lama: [3, 4, 5, 6, 7],
};

export const TASK_LABEL: Record<TaskId, string> = {
  1: "Mulai tunggu admisi",
  2: "Mulai layan admisi",
  3: "Selesai admisi / mulai tunggu poli",
  4: "Mulai layan poli (pemanggilan)",
  5: "Selesai poli / mulai tunggu farmasi",
  6: "Mulai layan farmasi",
  7: "Obat selesai",
  99: "Tidak hadir / batal",
};

export function urutanTask(jenisPasien: JenisPasien, tasks: readonly { taskid: TaskId }[]): TaskId[] {
  const urutan = TASK_SEQUENCE[jenisPasien];
  return tasks.some((t) => t.taskid === TASK_GUGUR) ? [...urutan, TASK_GUGUR] : [...urutan];
}
