import { z } from "zod";
import {
  CaraBayar,
  JenisPasien,
  NoRm,
  StatusAntrean,
  TANGGAL,
  Versi,
  type KirimTask,
  type SumberAntrean,
  type TaskId,
} from "./nilai";

const daftarStatus = z
  .string()
  .transform((s) => s.split(",").filter(Boolean))
  .pipe(z.array(StatusAntrean).max(13));

export const HalamanAntreanQuery = z.object({
  tanggal: TANGGAL.optional(),
  diubahSejak: z.iso.datetime().transform((s) => new Date(s)).optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const DaftarAntreanQuery = HalamanAntreanQuery.extend({
  status: daftarStatus.optional(),
  jenisPasien: JenisPasien.optional(),
  caraBayar: CaraBayar.optional(),
  poliId: z.uuid().optional(),
  loketId: z.uuid().optional(),
  kunjunganId: z.uuid().optional(),
});
export type DaftarAntreanQuery = z.infer<typeof DaftarAntreanQuery>;

export const AksiManual = z.enum(["hadir", "panggil", "layani", "tidakHadir"]);
export type AksiManual = z.infer<typeof AksiManual>;

export const UbahStatusInput = z.object({
  aksi: AksiManual,
  expectedVersion: Versi,
});
export type UbahStatusInput = z.infer<typeof UbahStatusInput>;

export const BatalAntreanInput = z.object({
  expectedVersion: Versi,
  alasan: z.string().trim().min(5, "Alasan pembatalan minimal 5 huruf").max(200),
});
export type BatalAntreanInput = z.infer<typeof BatalAntreanInput>;

export const TautkanPasienInput = z.object({
  expectedVersion: Versi,
  noRm: NoRm,
});
export type TautkanPasienInput = z.infer<typeof TautkanPasienInput>;

export interface TaskDTO {
  id: string;
  taskid: TaskId;
  waktu: string;
  kirim: KirimTask;
  percobaan: number;
  antreAt: string;
  terkirimAt: string | null;
  mode: string | null;
  galat: string | null;
}

export interface AntreanDTO {
  id: string;
  kodebooking: string;
  nomor: string;
  nomorPoli: string | null;
  nomorFarmasi: string | null;
  tanggal: string;
  sumber: SumberAntrean;
  jenisPasien: JenisPasien;
  caraBayar: CaraBayar;
  prioritas: boolean;
  status: StatusAntrean;
  statusAt: string;
  panggilanKe: number;
  dipanggilAt: string | null;
  dilewatiAt: string | null;
  estimasiAt: string | null;
  alasanBatal: string | null;
  pasien: { id: string; noRm: string; nama: string } | null;
  poli: { id: string; kode: string; kodeBpjs: string | null; nama: string; locationId: string } | null;
  dokter: { id: string; nama: string } | null;
  loket: { id: string; nama: string; huruf: string | null } | null;
  loketPemanggil: { id: string; nama: string } | null;
  kunjunganId: string | null;
  tasks: TaskDTO[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface RiwayatAntreanDTO {
  id: string;
  aksi: string;
  keterangan: string | null;
  data: unknown;
  oleh: string;
  waktu: string;
}

export interface AntreanDetailDTO extends AntreanDTO {
  riwayat: RiwayatAntreanDTO[];
}
