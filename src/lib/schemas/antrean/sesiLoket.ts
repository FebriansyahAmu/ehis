import { z } from "zod";
import type { AntreanDTO } from "./antrean";
import { Versi, type LayananLoket } from "./nilai";

export const SaringJenisPasien = z.enum(["Semua", "Baru", "Lama"]);
export type SaringJenisPasien = z.infer<typeof SaringJenisPasien>;

export const BukaSesiInput = z.object({
  loketId: z.uuid("Loket tidak valid"),
  jenisPasien: SaringJenisPasien.default("Semua"),
});
export type BukaSesiInput = z.infer<typeof BukaSesiInput>;

export const PanggilPasienInput = z.object({ expectedVersion: Versi });
export type PanggilPasienInput = z.infer<typeof PanggilPasienInput>;

export interface SesiLoketDTO {
  id: string;
  layanan: LayananLoket;
  loket: { id: string; nama: string; posId: string; pos: string };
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
  "panggilFarmasi",
  "lewatiFarmasi",
  "lewatiTelaah",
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

export interface MenungguLoketDTO {
  loket: string | null;
  jumlah: number;
}

export interface PanggilanLoketDTO {
  antrean: AntreanDTO;
  membantuLoket: string | null;
}
