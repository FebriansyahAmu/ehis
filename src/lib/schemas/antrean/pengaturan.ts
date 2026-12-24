import { z } from "zod";
import { AWALAN_FARMASI } from "@/lib/antrean/loketAntrean";
import { KelompokPasien, LayananLoket, Versi } from "./nilai";

const Nama = z.string().trim().min(1, "Nama wajib diisi").max(60, "Nama paling banyak 60 huruf");
const Urutan = z.number().int().min(0).max(999);
const HurufLoket = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{1,2}$/, "Huruf loket terdiri dari 1–2 huruf")
  .refine((huruf) => huruf !== AWALAN_FARMASI, `Huruf ${AWALAN_FARMASI} dipakai nomor farmasi. Pilih huruf lain`);
const KodePoli = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Kode poli terdiri dari 3 huruf");
const KodePoliBpjs = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{2,10}$/, "Kode poli BPJS tidak valid");
const DaftarPoli = z.array(z.uuid()).max(100);
const DaftarDepo = z.array(z.uuid()).max(50);
const DaftarKelompok = z.array(KelompokPasien).max(3);

export const MAKS_LOKET_AWAL = 20;

export const BuatPosInput = z.object({
  nama: Nama,
  layanan: LayananLoket.default("Admisi"),
  kelompokPasienBaru: DaftarKelompok.default([]),
  poliIds: DaftarPoli.default([]),
  jumlahLoket: z.number().int().min(0).max(MAKS_LOKET_AWAL).default(0),
});
export type BuatPosInput = z.infer<typeof BuatPosInput>;

export const UbahPosInput = z.object({
  expectedVersion: Versi,
  nama: Nama.optional(),
  urutan: Urutan.optional(),
  kelompokPasienBaru: DaftarKelompok.optional(),
  poliIds: DaftarPoli.optional(),
  depoIds: DaftarDepo.optional(),
});
export type UbahPosInput = z.infer<typeof UbahPosInput>;

export const BuatLoketInput = z.object({
  nama: Nama,
  huruf: HurufLoket.optional(),
  terimaNomor: z.boolean().default(true),
});
export type BuatLoketInput = z.infer<typeof BuatLoketInput>;

export const UbahLoketInput = z.object({
  expectedVersion: Versi,
  nama: Nama.optional(),
  huruf: HurufLoket.optional(),
  terimaNomor: z.boolean().optional(),
  urutan: Urutan.optional(),
});
export type UbahLoketInput = z.infer<typeof UbahLoketInput>;

export const BuatPoliInput = z.object({
  locationId: z.uuid("Poliklinik tidak valid"),
  kode: KodePoli,
  kodeBpjs: KodePoliBpjs.nullish(),
  aktif: z.boolean().default(true),
});
export type BuatPoliInput = z.infer<typeof BuatPoliInput>;

export const UbahPoliInput = z.object({
  expectedVersion: Versi,
  kode: KodePoli.optional(),
  kodeBpjs: KodePoliBpjs.nullish(),
  aktif: z.boolean().optional(),
});
export type UbahPoliInput = z.infer<typeof UbahPoliInput>;

export interface PoliAntreanDTO {
  id: string;
  locationId: string;
  kode: string;
  kodeBpjs: string | null;
  nama: string;
  aktif: boolean;
  version: number;
}

export interface CalonPoliDTO {
  locationId: string;
  nama: string;
}

export interface DepoDTO {
  id: string;
  kode: string;
  nama: string;
}

export interface LoketDTO {
  id: string;
  posId: string;
  nama: string;
  huruf: string | null;
  terimaNomor: boolean;
  urutan: number;
  version: number;
}

export interface PosDTO {
  id: string;
  nama: string;
  layanan: LayananLoket;
  urutan: number;
  kelompokPasienBaru: KelompokPasien[];
  poliIds: string[];
  depo: DepoDTO[];
  loket: LoketDTO[];
  version: number;
}
