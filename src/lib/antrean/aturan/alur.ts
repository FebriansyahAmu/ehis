import {
  STATUS_DI_FARMASI,
  STATUS_DI_LOKET,
  STATUS_DI_POLI,
  TASK_GUGUR,
  TASK_ID,
  type JenisPasien,
  type StatusAntrean,
  type TahapPanggil,
  type TaskId,
} from "@/lib/schemas/antrean/nilai";

interface Langkah {
  dari: readonly StatusAntrean[];
  ke: StatusAntrean;
  task?: TaskId;
  memanggil?: true;
  melewati?: true;
}

export const SEBELUM_POLI: readonly StatusAntrean[] = ["Booked", ...STATUS_DI_LOKET];
const BELUM_SELESAI: readonly StatusAntrean[] = [...SEBELUM_POLI, ...STATUS_DI_POLI, ...STATUS_DI_FARMASI];

const LANGKAH = {
  hadirAdmisi: { dari: ["Booked"], ke: "MenungguAdmisi", task: 1 },
  panggilAdmisi: { dari: ["MenungguAdmisi", "DipanggilAdmisi"], ke: "DipanggilAdmisi", memanggil: true },
  layaniAdmisi: { dari: ["DipanggilAdmisi"], ke: "DilayaniAdmisi", task: 2 },
  daftarPoli: { dari: SEBELUM_POLI, ke: "MenungguPoli", task: 3 },
  panggilPoli: { dari: ["MenungguPoli", "DipanggilPoli"], ke: "DipanggilPoli", task: 4, memanggil: true },
  layaniPoli: { dari: ["MenungguPoli", "DipanggilPoli"], ke: "DilayaniPoli", task: 4 },
  selesaiPoli: { dari: ["DilayaniPoli"], ke: "Selesai", task: 5 },
  keFarmasi: { dari: ["DilayaniPoli"], ke: "MenungguFarmasi", task: 5 },
  bukaLagi: { dari: [...STATUS_DI_FARMASI, "Selesai"], ke: "DilayaniPoli" },
  panggilFarmasi: { dari: STATUS_DI_FARMASI, ke: "DipanggilFarmasi", memanggil: true },
  lewatiFarmasi: { dari: ["DipanggilFarmasi"], ke: "DilayaniFarmasi", melewati: true },
  lewatiTelaah: { dari: ["DipanggilFarmasi"], ke: "MenungguFarmasi", melewati: true },
  layaniFarmasi: { dari: ["MenungguFarmasi", "DipanggilFarmasi"], ke: "DilayaniFarmasi", task: 6 },
  tungguTelaah: { dari: ["DipanggilFarmasi", "DilayaniFarmasi"], ke: "MenungguFarmasi" },
  selesaiFarmasi: { dari: STATUS_DI_FARMASI, ke: "Selesai", task: 7 },
  tutupFarmasi: { dari: STATUS_DI_FARMASI, ke: "Selesai" },
  tidakHadir: { dari: SEBELUM_POLI, ke: "TidakHadir", task: 99 },
  batal: { dari: BELUM_SELESAI, ke: "Batal", task: 99 },
} as const satisfies Record<string, Langkah>;

export type AksiAntrean = keyof typeof LANGKAH;

export const AKSI_PANGGIL: Record<TahapPanggil, AksiAntrean> = {
  Admisi: "panggilAdmisi",
  Poli: "panggilPoli",
  Farmasi: "panggilFarmasi",
};

const TASK_KHUSUS_PASIEN_BARU: readonly TaskId[] = [1, 2];

export interface KeadaanAntrean {
  status: StatusAntrean;
  jenisPasien: JenisPasien;
  panggilanKe: number;
  tasks: readonly { taskid: number; waktu: Date }[];
}

export interface TaskBaru {
  taskid: TaskId;
  waktu: Date;
}

export interface HasilLangkah {
  status: StatusAntrean;
  panggilanKe: number;
  memanggil: boolean;
  melewati: boolean;
  tasks: TaskBaru[];
}

const perluDicatat = (taskid: TaskId, tujuan: TaskId, jenisPasien: JenisPasien): boolean => {
  if (jenisPasien === "Lama" && TASK_KHUSUS_PASIEN_BARU.includes(taskid)) return false;
  return tujuan === TASK_GUGUR ? taskid === TASK_GUGUR : taskid <= tujuan;
};

function susunTask(k: KeadaanAntrean, tujuan: TaskId | undefined, kini: Date): TaskBaru[] {
  if (tujuan === undefined) return [];
  const tertinggi = Math.max(0, ...k.tasks.map((t) => t.taskid));
  const mulai = Math.max(kini.getTime(), ...k.tasks.map((t) => t.waktu.getTime() + 1));
  return TASK_ID.filter((id) => id > tertinggi && perluDicatat(id, tujuan, k.jenisPasien)).map((taskid, i) => ({
    taskid,
    waktu: new Date(mulai + i),
  }));
}

export function bisaLangkah(status: StatusAntrean, aksi: AksiAntrean): boolean {
  const langkah: Langkah = LANGKAH[aksi];
  return langkah.dari.includes(status);
}

export function langkahkan(k: KeadaanAntrean, aksi: AksiAntrean, kini: Date): HasilLangkah | null {
  if (!bisaLangkah(k.status, aksi)) return null;
  const langkah: Langkah = LANGKAH[aksi];
  const memanggil = langkah.memanggil === true;
  const memanggilUlang = memanggil && k.status === langkah.ke;
  return {
    status: langkah.ke,
    panggilanKe: memanggil ? (memanggilUlang ? k.panggilanKe + 1 : 1) : k.panggilanKe,
    memanggil,
    melewati: langkah.melewati === true,
    tasks: susunTask(k, langkah.task, kini),
  };
}
