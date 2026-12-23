import { TASK_GUGUR, type JenisPasien, type TaskId } from "@/lib/schemas/antrean/nilai";
import { TASK_SEQUENCE } from "./task";

export interface WaktuTask {
  taskid: TaskId;
  waktu: number;
}

export interface UrutanWaktu {
  jenisPasien: JenisPasien;
  tasks: readonly WaktuTask[];
}

export interface BatasWaktu {
  min?: WaktuTask;
  max?: WaktuTask;
}

export type HasilWaktu = { ok: true; waktu: number } | { ok: false; error: string };

export function batasWaktu({ jenisPasien, tasks }: UrutanWaktu, taskid: TaskId): BatasWaktu {
  const urutan = TASK_SEQUENCE[jenisPasien];
  const posisi = (id: TaskId) => (id === TASK_GUGUR ? urutan.length : urutan.indexOf(id));
  const lain = tasks.filter((t) => t.taskid !== taskid).toSorted((a, b) => a.waktu - b.waktu);
  return {
    min: lain.findLast((t) => posisi(t.taskid) < posisi(taskid)),
    max: lain.find((t) => posisi(t.taskid) > posisi(taskid)),
  };
}

const detik = (ms: number) => Math.floor(ms / 1000);

export const samaDetik = (a: number, b: number): boolean => detik(a) === detik(b);

export function periksaWaktu(urutan: UrutanWaktu, taskid: TaskId, waktu: number, sekarang: number): HasilWaktu {
  if (!Number.isFinite(waktu)) return { ok: false, error: "Waktu tidak terbaca" };
  const { min, max } = batasWaktu(urutan, taskid);
  if (min && detik(waktu) < detik(min.waktu)) return { ok: false, error: `Lebih awal dari task ${min.taskid}` };
  if (max && detik(waktu) > detik(max.waktu)) return { ok: false, error: `Melewati task ${max.taskid}` };
  if (detik(waktu) > detik(sekarang)) return { ok: false, error: "Waktu belum terjadi" };
  return { ok: true, waktu: Math.min(Math.max(waktu, min?.waktu ?? waktu), max?.waktu ?? Infinity) };
}

const JAM_BERTITIK = /^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?$/;
const JAM_RAPAT = /^(\d{2})(\d{2})(\d{2})?$/;

export function parseJam(teks: string, acuan: number): number | null {
  const cocok = JAM_BERTITIK.exec(teks.trim()) ?? JAM_RAPAT.exec(teks.trim());
  if (!cocok) return null;
  const [jam, menit, dtk] = [Number(cocok[1]), Number(cocok[2]), Number(cocok[3] ?? 0)];
  if (jam > 23 || menit > 59 || dtk > 59) return null;
  return new Date(acuan).setHours(jam, menit, dtk, 0);
}
