import { z } from "zod";
import { HalamanAntreanQuery } from "./antrean";
import { TANGGAL } from "./nilai";

export const MonitoringQuery = HalamanAntreanQuery;
export type MonitoringQuery = z.infer<typeof MonitoringQuery>;

export const KoreksiWaktuInput = z.object({
  waktu: z.iso.datetime({ offset: true, message: "Waktu tidak valid" }),
  alasan: z.string().trim().min(5, "Alasan koreksi minimal 5 huruf").max(200, "Alasan paling banyak 200 huruf"),
});
export type KoreksiWaktuInput = z.infer<typeof KoreksiWaktuInput>;

export const KirimUlangInput = z.object({
  tanggal: TANGGAL.optional(),
  taskIds: z.array(z.uuid()).min(1).max(200).optional(),
});
export type KirimUlangInput = z.infer<typeof KirimUlangInput>;

export const ModeKirim = z.enum(["mock", "sandbox", "prod"]);
export type ModeKirim = z.infer<typeof ModeKirim>;

export interface KirimUlangDTO {
  dijadwalkan: number;
}
