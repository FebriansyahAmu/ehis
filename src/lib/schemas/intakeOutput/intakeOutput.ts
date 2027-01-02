import { z } from "zod";
import type { IwlManual, Masa, Pengukuran } from "@/lib/cairan/balans";
import type { AsalCairan, TerapiMasuk } from "@/lib/cairan/terapiMasuk";
import { galatVolume, VOLUME_TERBANYAK } from "@/lib/cairan/volume";
import type { AturanShift, Shift } from "@/lib/shift/jamShift";

export const IOTipe = z.enum(["intake", "output"]);
export type IOTipe = z.infer<typeof IOTipe>;

export const KATEGORI_MASUK = ["Oral", "IV", "NGT", "Transfusi", "Lainnya"] as const;
export const KATEGORI_KELUAR = ["Urine", "Drainase", "Feses", "Muntah", "Perdarahan", "Lainnya"] as const;
export type IOKategori = (typeof KATEGORI_MASUK)[number] | (typeof KATEGORI_KELUAR)[number];

export const BATAS_CAIRAN = { volume: VOLUME_TERBANYAK, iwl: 10_000, teks: 500, alasan: 300, baris: 30 } as const;

const teks = z.string().trim().max(BATAS_CAIRAN.teks).optional();
const isian = { subKategori: teks, volume: z.number() };

const AsalInput = z.discriminatedUnion("jenis", [
  z.object({ jenis: z.literal("Terapi"), id: z.uuid(), hingga: z.iso.datetime().nullable() }),
  z.object({ jenis: z.literal("MAR"), id: z.uuid() }),
]);
export type AsalInput = z.infer<typeof AsalInput>;

const BarisCairanInput = z
  .discriminatedUnion("tipe", [
    z.object({ tipe: z.literal("intake"), kategori: z.enum(KATEGORI_MASUK), asal: AsalInput.optional(), ...isian }),
    z.object({ tipe: z.literal("output"), kategori: z.enum(KATEGORI_KELUAR), ...isian }),
  ])
  .superRefine(({ kategori, volume }, ctx) => {
    const message = galatVolume(kategori, volume);
    if (message) ctx.addIssue({ code: "custom", path: ["volume"], message });
  });
export type BarisCairanInput = z.infer<typeof BarisCairanInput>;

export const CatatCairanInput = z.object({
  waktu: z.string().trim().min(1).max(40).optional(),
  catatan: teks,
  isi: z.array(BarisCairanInput).min(1, "Isi paling sedikit satu").max(BATAS_CAIRAN.baris),
});
export type CatatCairanInput = z.infer<typeof CatatCairanInput>;

export const BatalCairanInput = z.object({ alasan: z.string().trim().min(1, "Isi alasannya").max(BATAS_CAIRAN.alasan) });
export type BatalCairanInput = z.infer<typeof BatalCairanInput>;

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
  lain: boolean;
  asal: AsalCairan | null;
  batal: { pada: string; oleh: string | null; alasan: string | null } | null;
}

export interface TerapiBerjalanDTO extends TerapiMasuk {
  id: string;
  nama: string;
  hingga: string | null;
  manualPada: string | null;
}

export interface ObatInfusDTO {
  id: string;
  nama: string;
  pada: string;
}

export interface CairanBerjalanDTO {
  terapi: TerapiBerjalanDTO[];
  obat: ObatInfusDTO[];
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
  bolehTarget: boolean;
  pengukuran: Pengukuran[];
  iwlManual: IwlManual[];
  aturanShift: AturanShift;
  masa: Masa;
}
