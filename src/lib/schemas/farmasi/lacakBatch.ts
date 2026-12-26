import { z } from "zod";

export const MIN_NOMOR = 2;
export const MAKS_NOMOR = 60;
export const MAKS_BATCH = 20;
export const MAKS_PENERIMA = 1000;

export const JENIS_BARANG = ["Obat", "BMHP"] as const;
export type JenisBarang = (typeof JENIS_BARANG)[number];

export type AsalBarang = "Resep" | "Ruangan" | "BMHP";

const NomorBatch = z.string().trim().max(MAKS_NOMOR);

export const CariBatchQuery = z.object({ q: NomorBatch.min(MIN_NOMOR) });
export type CariBatchQuery = z.infer<typeof CariBatchQuery>;

export const PenerimaBatchQuery = z.object({
  jenis: z.enum(JENIS_BARANG),
  itemId: z.uuid(),
  batchNo: NomorBatch.min(1),
});
export type PenerimaBatchQuery = z.infer<typeof PenerimaBatchQuery>;

export interface BatchDitemukanDTO extends PenerimaBatchQuery {
  nama: string;
  keterangan: string;
  satuan: string;
  kedaluwarsa: string | null;
  sisa: number;
}

export interface PenerimaBatchDTO {
  kunjunganId: string;
  noRM: string;
  nama: string;
  noHp: string | null;
  unit: string;
  ruangan: string | null;
  dilayani: boolean;
  jumlah: number;
  kembali: number;
  pertama: string;
  terakhir: string;
  asal: AsalBarang[];
  perkiraan: boolean;
  resepId: string | null;
}

export interface SisaBatchDTO {
  lokasi: string;
  jumlah: number;
}

export interface LacakBatchDTO {
  penerima: PenerimaBatchDTO[];
  total: number;
  sisa: SisaBatchDTO[];
}
