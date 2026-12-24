import { z } from "zod";
import type { StatusAntrean } from "./nilai";

export const HURUF_NAMA_MIN = 3;

export const CariPasienFarmasiInput = z.object({
  nama: z
    .string()
    .trim()
    .min(HURUF_NAMA_MIN, `Nama paling sedikit ${HURUF_NAMA_MIN} huruf`)
    .max(60, "Nama paling banyak 60 huruf")
    .regex(/^[\p{L} .'-]+$/u, "Nama hanya berisi huruf"),
  tanggalLahir: z.iso.date("Tanggal lahir harus berformat YYYY-MM-DD"),
});
export type CariPasienFarmasiInput = z.infer<typeof CariPasienFarmasiInput>;

export interface KunjunganFarmasiDTO {
  kodebooking: string;
  nama: string | null;
  poli: string | null;
  dokter: string | null;
}

export interface TiketFarmasiDTO extends KunjunganFarmasiDTO {
  nomor: string;
  tanggal: string;
  status: StatusAntrean;
  diDepan: number;
  sudahAda: boolean;
}
