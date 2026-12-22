import { z } from "zod";
import type { AntreanDTO } from "./antrean";

export const SaringJenisPasien = z.enum(["Semua", "Baru", "Lama"]);
export type SaringJenisPasien = z.infer<typeof SaringJenisPasien>;

export const BukaSesiInput = z.object({
  loketId: z.uuid("Loket tidak valid"),
  jenisPasien: SaringJenisPasien.default("Semua"),
});
export type BukaSesiInput = z.infer<typeof BukaSesiInput>;

export interface SesiLoketDTO {
  id: string;
  loket: { id: string; nama: string; huruf: string; posId: string; pos: string };
  petugas: string;
  milikSaya: boolean;
  jenisPasien: SaringJenisPasien;
  dibukaAt: string;
  ditutupAt: string | null;
}

export const AKSI_DI_LOKET = [
  "bukaLoket",
  "tutupLoket",
  "panggilAdmisi",
  "layaniAdmisi",
  "tidakHadir",
  "batal",
] as const;
export type AksiDiLoket = (typeof AKSI_DI_LOKET)[number];

export interface RiwayatLoketDTO {
  id: string;
  aksi: AksiDiLoket;
  nomor: string | null;
  keterangan: string | null;
  oleh: string;
  waktu: string;
}

export interface PanggilanLoketDTO {
  antrean: AntreanDTO;
  membantuLoket: string | null;
}
