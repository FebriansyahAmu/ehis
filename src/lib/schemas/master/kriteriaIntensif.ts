import { z } from "zod";
import { BANDING_DUA, BANDING_KEADAAN, BANDING_SATU } from "@/lib/intensif/kriteria/batas";
import { KELOMPOK_KRITERIA, type IsiKriteria } from "@/lib/intensif/kriteria/kriteria";
import { KODE_ANGKA, KODE_KEADAAN } from "@/lib/intensif/kriteria/parameter";
import { JENIS_INTENSIF, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";

export const PANJANG_KRITERIA = { teks: 250, sumber: 120, sk: 80, penyusun: 160 } as const;
export const MAKS_KRITERIA = 40;

const Nilai = z.number({ error: "Isi dengan angka" }).min(0, "Angkanya tidak boleh kurang dari 0").max(10_000, "Angkanya terlalu besar");
const Angka = z.enum(KODE_ANGKA, { error: "Pilih datanya" });

const BatasInput = z.discriminatedUnion("banding", [
  z.strictObject({ banding: z.enum(BANDING_SATU), parameter: Angka, nilai: Nilai }),
  z.strictObject({ banding: z.enum(BANDING_DUA), parameter: Angka, nilai: Nilai, sampai: Nilai })
    .refine(({ nilai, sampai }) => sampai > nilai, { path: ["sampai"], message: "Batas atas harus lebih besar dari batas bawah" }),
  z.strictObject({ banding: z.enum(BANDING_KEADAAN), parameter: z.enum(KODE_KEADAAN, { error: "Pilih datanya" }) }),
]);

export const KriteriaInput = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  kelompok: z.enum(KELOMPOK_KRITERIA, { error: "Pilih kelompoknya" }),
  teks: z.string().trim().min(3, "Tulis kriterianya").max(PANJANG_KRITERIA.teks, `Paling banyak ${PANJANG_KRITERIA.teks} huruf`),
  batas: BatasInput.nullable(),
  sumber: z.string().trim().max(PANJANG_KRITERIA.sumber, `Paling banyak ${PANJANG_KRITERIA.sumber} huruf`),
});

const Daftar = z.array(KriteriaInput)
  .max(MAKS_KRITERIA, `Paling banyak ${MAKS_KRITERIA} kriteria`)
  .refine((daftar) => new Set(daftar.map(({ id }) => id)).size === daftar.length, "Ada kriteria yang tercatat dua kali");

const Versi = z.number().int().min(0);

export const KriteriaParam = z.object({ id: z.uuid() });

export const ASAL_DRAF = ["acuan", "berlaku", "kosong"] as const;
export type AsalDraf = (typeof ASAL_DRAF)[number];

export const BuatDrafInput = z.strictObject({ jenis: z.enum(JENIS_INTENSIF), dari: z.enum(ASAL_DRAF) });
export type BuatDrafInput = z.infer<typeof BuatDrafInput>;

export const SimpanDrafInput = z.strictObject({ masuk: Daftar, keluar: Daftar, expectedVersion: Versi });
export type SimpanDrafInput = z.infer<typeof SimpanDrafInput>;

export const HapusDrafInput = z.strictObject({ expectedVersion: Versi });
export type HapusDrafInput = z.infer<typeof HapusDrafInput>;

export const BerlakukanInput = z.strictObject({
  nomorSk: z.string().trim().min(1, "Isi nomor SK").max(PANJANG_KRITERIA.sk, `Paling banyak ${PANJANG_KRITERIA.sk} huruf`),
  tanggalSk: z.iso.date("Isi tanggal SK"),
  penyusun: z.string().trim().min(1, "Isi penyusunnya").max(PANJANG_KRITERIA.penyusun, `Paling banyak ${PANJANG_KRITERIA.penyusun} huruf`),
  expectedVersion: Versi,
});
export type BerlakukanInput = z.infer<typeof BerlakukanInput>;

export type StatusKriteria = "Draf" | "Berlaku" | "Digantikan";

export interface PengesahanDTO {
  versi: number;
  nomorSk: string;
  tanggalSk: string;
  penyusun: string;
  berlakuAt: string;
  berlakuOleh: string;
  digantikanAt: string | null;
}

export interface KriteriaIntensifDTO extends IsiKriteria {
  id: string;
  jenis: JenisIntensif;
  status: StatusKriteria;
  pengesahan: PengesahanDTO | null;
  diubahOleh: string;
  diubahAt: string;
  version: number;
}

export interface VersiLamaDTO extends PengesahanDTO {
  id: string;
  jumlahMasuk: number;
  jumlahKeluar: number;
}

export interface KriteriaJenisDTO {
  jenis: JenisIntensif;
  jumlahRuangan: number;
  draf: KriteriaIntensifDTO | null;
  berlaku: KriteriaIntensifDTO | null;
  lama: VersiLamaDTO[];
}
