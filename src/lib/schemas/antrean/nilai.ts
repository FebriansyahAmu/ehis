import { z } from "zod";

export const STATUS_ANTREAN = [
  "Booked",
  "MenungguAdmisi",
  "DipanggilAdmisi",
  "DilayaniAdmisi",
  "MenungguPoli",
  "DipanggilPoli",
  "DilayaniPoli",
  "MenungguFarmasi",
  "DipanggilFarmasi",
  "DilayaniFarmasi",
  "Selesai",
  "TidakHadir",
  "Batal",
] as const;
export const StatusAntrean = z.enum(STATUS_ANTREAN);
export type StatusAntrean = z.infer<typeof StatusAntrean>;

export const STATUS_AKHIR: readonly StatusAntrean[] = ["Selesai", "TidakHadir", "Batal"];
export const STATUS_GUGUR: readonly StatusAntrean[] = ["TidakHadir", "Batal"];
export const STATUS_DI_LOKET: readonly StatusAntrean[] = ["MenungguAdmisi", "DipanggilAdmisi", "DilayaniAdmisi"];
export const STATUS_DI_POLI: readonly StatusAntrean[] = ["MenungguPoli", "DipanggilPoli", "DilayaniPoli"];
export const STATUS_DI_FARMASI: readonly StatusAntrean[] = ["MenungguFarmasi", "DipanggilFarmasi", "DilayaniFarmasi"];

export const TASK_ID = [1, 2, 3, 4, 5, 6, 7, 99] as const;
export type TaskId = (typeof TASK_ID)[number];
export const TASK_GUGUR: TaskId = 99;

export const KirimTask = z.enum(["menunggu", "diproses", "terkirim", "gagal", "tertahan", "dilewati"]);
export type KirimTask = z.infer<typeof KirimTask>;

export const SumberAntrean = z.enum(["Onsite", "Loket", "MJKN", "Website"]);
export type SumberAntrean = z.infer<typeof SumberAntrean>;

export const JenisPasien = z.enum(["Baru", "Lama"]);
export type JenisPasien = z.infer<typeof JenisPasien>;

export const CaraBayar = z.enum(["BPJS", "Umum"]);
export type CaraBayar = z.infer<typeof CaraBayar>;

export const KelompokPasien = z.enum(["BPJS", "Umum", "Prioritas"]);
export type KelompokPasien = z.infer<typeof KelompokPasien>;

export const TahapPanggil = z.enum(["Admisi", "Poli", "Farmasi"]);
export type TahapPanggil = z.infer<typeof TahapPanggil>;

export const LayananLoket = z.enum(["Admisi", "Farmasi"]);
export type LayananLoket = z.infer<typeof LayananLoket>;

export const TANGGAL = z.iso.date("Tanggal harus berformat YYYY-MM-DD");
export const NoRm = z.string().trim().regex(/^\d{6,12}$/, "No. rekam medis tidak valid");
export const Versi = z.number().int().min(0);

export const IdParam = z.object({ id: z.uuid("ID tidak valid") });
export type IdParam = z.infer<typeof IdParam>;

export const HapusQuery = z.object({ expectedVersion: z.coerce.number().int().min(0) });
export type HapusQuery = z.infer<typeof HapusQuery>;
