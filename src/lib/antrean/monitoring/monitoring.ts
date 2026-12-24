import { TASK_SEQUENCE } from "@/lib/antrean/aturan/task";
import type { UrutanWaktu } from "@/lib/antrean/aturan/waktuTask";
import type { AntreanDTO, TaskDTO } from "@/lib/schemas/antrean/antrean";
import { KirimTask, TASK_GUGUR, type TaskId } from "@/lib/schemas/antrean/nilai";

const MENIT = 60_000;
const BATAS_TUNGGU_POLI_MS = 60 * MENIT;
const BATAS_KIRIM_MS = 15 * MENIT;

type Kiriman = Pick<TaskDTO, "taskid" | "kirim" | "galat">;
type Tasks = readonly Kiriman[];
type BerTask = Pick<AntreanDTO, "jenisPasien" | "tasks">;

export const KEADAAN_TASK = [...KirimTask.options, "koreksiDitolak"] as const;
export type KeadaanTask = (typeof KEADAAN_TASK)[number];

export const keadaanTask = ({ kirim, galat }: Pick<Kiriman, "kirim" | "galat">): KeadaanTask =>
  kirim === "terkirim" && galat !== null ? "koreksiDitolak" : kirim;

export const perluKirimUlang = (t: Pick<Kiriman, "kirim" | "galat">): boolean =>
  t.kirim === "gagal" || keadaanTask(t) === "koreksiDitolak";

export type JumlahKirim = Record<KeadaanTask, number>;

export const jumlahKirim = (tasks: Tasks): JumlahKirim =>
  Object.fromEntries(
    KEADAAN_TASK.map((k) => [k, tasks.filter((t) => keadaanTask(t) === k).length]),
  ) as JumlahKirim;

export type KeadaanKirim = "gagal" | "antre" | "tertahan" | "lengkap" | "dilewati";
const URUT_KEADAAN: readonly KeadaanKirim[] = ["gagal", "antre", "tertahan", "lengkap", "dilewati"];

export function keadaanKirim(tasks: Tasks): KeadaanKirim {
  const n = jumlahKirim(tasks);
  if (n.gagal + n.koreksiDitolak > 0) return "gagal";
  if (n.menunggu + n.diproses > 0) return "antre";
  if (n.tertahan > 0) return "tertahan";
  return n.terkirim > 0 ? "lengkap" : "dilewati";
}

export type SebabTertahan = "pendaftaran" | "kodePoli";

export function sebabTertahan({ poli, dokter, tasks }: Pick<AntreanDTO, "poli" | "dokter" | "tasks">): SebabTertahan | null {
  if (!tasks.some((t) => t.kirim === "tertahan")) return null;
  return poli?.kodeBpjs === null && dokter ? "kodePoli" : "pendaftaran";
}

export function penahanKirim(tasks: Tasks): TaskId | null {
  if (tasks.some((t) => t.taskid === TASK_GUGUR)) return null;
  const gagal = tasks.filter((t) => t.kirim === "gagal").map((t) => t.taskid);
  const tertahan = tasks.some((t) => t.kirim === "menunggu" && gagal.some((id) => id < t.taskid));
  return tertahan ? Math.min(...gagal) as TaskId : null;
}

export const terlambatKirim = (t: Pick<TaskDTO, "kirim" | "antreAt">, sekarang: number): boolean =>
  t.kirim === "menunggu" && sekarang - Date.parse(t.antreAt) > BATAS_KIRIM_MS;

export const urutkanMonitor = (daftar: Iterable<AntreanDTO>): AntreanDTO[] =>
  [...daftar]
    .map((antrean) => ({ antrean, urut: URUT_KEADAAN.indexOf(keadaanKirim(antrean.tasks)) }))
    .sort((a, b) => a.urut - b.urut || b.antrean.createdAt.localeCompare(a.antrean.createdAt))
    .map(({ antrean }) => antrean);

export interface RingkasanMonitor {
  task: JumlahKirim;
  wajib: number;
  diterima: number;
  perluUlang: number;
  antrean: Record<KeadaanKirim, number>;
  kepatuhan: number | null;
}

export function ringkasMonitor(daftar: readonly Pick<AntreanDTO, "tasks">[]): RingkasanMonitor {
  const semua = daftar.flatMap((a) => a.tasks);
  const task = jumlahKirim(semua);
  const wajib = semua.length - task.dilewati - task.tertahan;
  const diterima = task.terkirim + task.koreksiDitolak;
  const keadaan = daftar.map((a) => keadaanKirim(a.tasks));
  return {
    task,
    wajib,
    diterima,
    perluUlang: task.gagal + task.koreksiDitolak,
    antrean: Object.fromEntries(
      URUT_KEADAAN.map((k) => [k, keadaan.filter((x) => x === k).length]),
    ) as RingkasanMonitor["antrean"],
    kepatuhan: wajib > 0 ? Math.floor((diterima / wajib) * 100) : null,
  };
}

const TAHAP_WAKTU = [
  { key: "tunggu-admisi", label: "Tunggu admisi", jenis: "tunggu", dari: 1, ke: 2 },
  { key: "layan-admisi", label: "Layanan admisi", jenis: "layan", dari: 2, ke: 3 },
  { key: "tunggu-poli", label: "Tunggu poli", jenis: "tunggu", dari: 3, ke: 4 },
  { key: "layan-poli", label: "Layanan poli", jenis: "layan", dari: 4, ke: 5 },
  { key: "tunggu-farmasi", label: "Tunggu farmasi", jenis: "tunggu", dari: 5, ke: 6 },
  { key: "layan-farmasi", label: "Layanan farmasi", jenis: "layan", dari: 6, ke: 7 },
] as const satisfies readonly { key: string; label: string; jenis: "tunggu" | "layan"; dari: TaskId; ke: TaskId }[];

export type LamaTahap = (typeof TAHAP_WAKTU)[number] & { median: number | null; n: number };

function median(nilai: readonly number[]): number | null {
  if (nilai.length === 0) return null;
  const urut = nilai.toSorted((a, b) => a - b);
  const tengah = Math.floor(urut.length / 2);
  return urut.length % 2 === 1 ? urut[tengah] : (urut[tengah - 1] + urut[tengah]) / 2;
}

function jarakTask({ tasks }: BerTask, dari: TaskId, ke: TaskId): number | null {
  const waktu = (id: TaskId) => tasks.find((t) => t.taskid === id)?.waktu;
  const [awal, akhir] = [waktu(dari), waktu(ke)];
  if (awal === undefined || akhir === undefined) return null;
  const jarak = Date.parse(akhir) - Date.parse(awal);
  return jarak >= 0 ? jarak : null;
}

const jarakSemua = (daftar: readonly BerTask[], dari: (a: BerTask) => TaskId, ke: TaskId): number[] =>
  daftar.map((a) => jarakTask(a, dari(a), ke)).filter((ms) => ms !== null);

export const lamaTahap = (daftar: readonly BerTask[]): LamaTahap[] =>
  TAHAP_WAKTU.map((tahap) => {
    const lama = jarakSemua(daftar, () => tahap.dari, tahap.ke);
    return { ...tahap, median: median(lama), n: lama.length };
  });

export interface TungguPoli {
  n: number;
  tepat: number;
}

export function tungguSampaiPoli(daftar: readonly BerTask[]): TungguPoli {
  const lama = jarakSemua(daftar, (a) => TASK_SEQUENCE[a.jenisPasien][0], 4);
  return { n: lama.length, tepat: lama.filter((ms) => ms <= BATAS_TUNGGU_POLI_MS).length };
}

export const urutanWaktu = ({ jenisPasien, tasks }: BerTask): UrutanWaktu => ({
  jenisPasien,
  tasks: tasks.map((t) => ({ taskid: t.taskid, waktu: Date.parse(t.waktu) })),
});
