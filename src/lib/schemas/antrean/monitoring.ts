import { z } from "zod";
import type { AntreanDTO } from "./antrean";
import { TANGGAL, type KirimTask } from "./nilai";

export const MonitoringQuery = z.object({ tanggal: TANGGAL.optional() });
export type MonitoringQuery = z.infer<typeof MonitoringQuery>;

export const KoreksiWaktuInput = z.object({
  waktu: z.iso.datetime({ offset: true, message: "Waktu tidak valid" }),
  alasan: z.string().trim().min(5, "Alasan koreksi minimal 5 huruf").max(200),
});
export type KoreksiWaktuInput = z.infer<typeof KoreksiWaktuInput>;

export const KirimUlangInput = z.object({
  tanggal: TANGGAL.optional(),
  taskIds: z.array(z.uuid()).min(1).max(200).optional(),
});
export type KirimUlangInput = z.infer<typeof KirimUlangInput>;

export interface MonitoringDTO {
  tanggal: string;
  mode: string;
  jumlah: Record<KirimTask, number>;
  antrean: AntreanDTO[];
}

export interface KirimUlangDTO {
  dijadwalkan: number;
}
