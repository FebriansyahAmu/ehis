import { z } from "zod";
import type { IwlManual, Masa, Pengukuran } from "@/lib/cairan/balans";
import type { AturanShift, Shift } from "@/lib/shift/jamShift";

export const IOTipe = z.enum(["intake", "output"]);
export type IOTipe = z.infer<typeof IOTipe>;

export const KATEGORI_MASUK = ["Oral", "IV", "NGT", "Transfusi", "Lainnya"] as const;
export const KATEGORI_KELUAR = ["Urine", "Drainase", "Feses", "Muntah", "Perdarahan", "Lainnya"] as const;
export type IOKategori = (typeof KATEGORI_MASUK)[number] | (typeof KATEGORI_KELUAR)[number];

export const BATAS_CAIRAN = { volume: 20_000, iwl: 10_000, teks: 500 } as const;

const teks = z.string().trim().max(BATAS_CAIRAN.teks).optional();
const volume = z.number().int("Volume harus bilangan bulat").min(1, "Volume minimal 1 mL").max(BATAS_CAIRAN.volume, "Volume tidak wajar");
const isian = { waktu: z.string().min(1, "Isi jam pencatatan"), subKategori: teks, volume, catatan: teks };

export const IOEntryInput = z.discriminatedUnion("tipe", [
  z.object({ tipe: z.literal("intake"), kategori: z.enum(KATEGORI_MASUK), ...isian }),
  z.object({ tipe: z.literal("output"), kategori: z.enum(KATEGORI_KELUAR), ...isian }),
]);
export type IOEntryInput = z.infer<typeof IOEntryInput>;

export const IOTargetInput = z.object({
  restriksiIntake: z.number().int().min(1).max(BATAS_CAIRAN.volume).nullable(),
  targetBalance: z.number().int().min(-BATAS_CAIRAN.volume).max(BATAS_CAIRAN.volume).nullable(),
  catatan: teks,
});
export type IOTargetInput = z.infer<typeof IOTargetInput>;

export const IwlManualInput = z.object({
  tanggal: z.iso.date(),
  volume: z.number().int().min(0).max(BATAS_CAIRAN.iwl, "IWL tidak wajar").nullable(),
});
export type IwlManualInput = z.infer<typeof IwlManualInput>;

export const IdParam = z.object({ id: z.uuid() });
export const ItemParam = z.object({ id: z.uuid(), itemId: z.uuid() });
export type ItemParam = z.infer<typeof ItemParam>;

export interface IOEntryDTO {
  id: string;
  pada: string;
  waktu: string;
  tanggal: string;
  shift: Shift;
  tipe: IOTipe;
  kategori: IOKategori;
  subKategori: string;
  volume: number;
  catatan: string;
  pencatat: string;
}

export interface IOTargetDTO {
  restriksiIntake: number | null;
  targetBalance: number | null;
  catatan: string;
  updatedBy: string;
  updatedAt: string;
}

export interface IntakeOutputDTO {
  entries: IOEntryDTO[];
  target: IOTargetDTO | null;
  pengukuran: Pengukuran[];
  iwlManual: IwlManual[];
  aturanShift: AturanShift;
  masa: Masa;
}
