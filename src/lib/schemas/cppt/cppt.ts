import { z } from "zod";

export const CpptProfesi = z.enum([
  "Dokter", "Perawat", "Bidan", "Apoteker", "Gizi", "Fisioterapi", "Lainnya",
]);
export type CpptProfesi = z.infer<typeof CpptProfesi>;

export const CpptJenis = z.enum(["SOAP", "SBAR", "TBAK"]);
export type CpptJenis = z.infer<typeof CpptJenis>;

export const TbakMetode = z.enum(["Telepon", "Lisan"]);
export type TbakMetode = z.infer<typeof TbakMetode>;

const narasi = z.string().trim().max(20_000).optional();
const Versi = z.number().int().min(0);

const isi = {
  subjektif: narasi,
  objektif: narasi,
  asesmen: narasi,
  planning: narasi,
  instruksi: narasi,
  tbakPemberi: z.string().trim().max(200).optional(),
  tbakMetode: TbakMetode.optional(),
  tbakTulis: z.boolean().optional(),
  tbakBaca: z.boolean().optional(),
  tbakKonfirmasi: z.boolean().optional(),
};

export const CpptItemInput = z.object({
  jenisCatatan: CpptJenis.default("SOAP"),
  ...isi,
});
export type CpptItemInput = z.infer<typeof CpptItemInput>;

export const CpptItemUpdate = z.object({
  expectedVersion: Versi,
  jenisCatatan: CpptJenis.optional(),
  ...isi,
});
export type CpptItemUpdate = z.infer<typeof CpptItemUpdate>;

export const CpptVerifikasiInput = z.object({ expectedVersion: Versi });
export type CpptVerifikasiInput = z.infer<typeof CpptVerifikasiInput>;

export const CpptFlagInput = z.object({ flagged: z.boolean() });
export type CpptFlagInput = z.infer<typeof CpptFlagInput>;

export const CpptItemParam = z.object({
  id: z.uuid(),
  itemId: z.uuid(),
});
export type CpptItemParam = z.infer<typeof CpptItemParam>;

export interface CpptIsiDTO {
  jenisCatatan: CpptJenis;
  subjektif?: string;
  objektif?: string;
  asesmen?: string;
  planning?: string;
  instruksi?: string;
  tbakPemberi?: string;
  tbakMetode?: TbakMetode;
  tbakTulis?: boolean;
  tbakBaca?: boolean;
  tbakKonfirmasi?: boolean;
}

export interface CpptEntryDTO extends CpptIsiDTO {
  id: string;
  waktu: string;
  tanggal: string;
  profesi: CpptProfesi;
  penulis: string;
  verified?: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  flagged?: boolean;
  authorUserId?: string;
  version: number;
  jumlahPerubahan: number;
}

export interface CpptDTO {
  kunjunganId: string;
  entries: CpptEntryDTO[];
}

export interface CpptRiwayatDTO {
  versi: number;
  isi: CpptIsiDTO;
  diubahOleh: string;
  diubahPada: string;
  verifiedBy?: string;
  verifiedAt?: string;
}
