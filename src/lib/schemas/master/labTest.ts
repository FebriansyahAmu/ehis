// Zod input + DTO — Master Katalog Laboratorium (schema "master").
// Model Tes → Parameter. DTO mirror LabTestRecord (FE: lib/master/labTestCatalog.ts) →
// zero-refactor saat wiring. `kategori` divalidasi via enum FE-facing (boleh spasi).
// Vocab FE⇄DB hanya status "Aktif"/"NonAktif" ⇄ active; sisanya pass-through (TEXT).
// Update mengganti parameters secara REPLACE-ALL (anak Tes, bukan entitas mandiri).

import { z } from "zod";
import { LOINC_PATTERN, isValidLoinc } from "@/lib/fhir/terminology";
import { SPESIMEN_SNOMED } from "@/lib/fhir/conceptMap";
import { galatRujukan } from "@/lib/lab/rujukanUmur";
import { SATUAN_USIA, type SatuanUsia } from "@/lib/master/labTestCatalog";

// ── LOINC (FHIR SatuSehat) — null/"" = kosongkan ─────────
// Bersama Katalog Radiologi. Format + check digit divalidasi lokal (R12, tanpa terminology server).
export const LoincCodeInput = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(
    z.string().regex(LOINC_PATTERN, "Format LOINC: angka-checkdigit (mis. 718-7)")
      .refine(isValidLoinc, "Check digit LOINC tidak valid").nullable(),
  )
  .nullish();
export const LoincDisplayInput = z.string().trim().max(200).transform((v) => (v === "" ? null : v)).nullish();

// ── Jenis spesimen SNOMED (FHIR Specimen.type, S6b) — hanya kode dari daftar terkurasi; null/"" = kosongkan ──
const SPESIMEN_KODE = new Set<string>(SPESIMEN_SNOMED.map((s) => s.code));
export const SpesimenSnomedInput = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.string().refine((v) => SPESIMEN_KODE.has(v), "Jenis spesimen SNOMED tidak dikenal").nullable())
  .nullish();

export const MAKS_BATAS_TAMBAHAN = 720;
const BatasTambahanInput = z.number().int().min(0).max(MAKS_BATAS_TAMBAHAN, `Batas umur sampel paling lama ${MAKS_BATAS_TAMBAHAN} jam`).nullish();

// ── Vocab terkontrol ──────────────────────────────────────
export const LabKategoriEnum = z.enum([
  "Hematologi", "Kimia Klinik", "Koagulasi", "Urinalisis", "Feses",
  "Serologi", "Imunologi", "Mikrobiologi", "Toksikologi", "Analisa Gas Darah",
]);
export type LabKategoriDTO = z.infer<typeof LabKategoriEnum>;

export const LabResultTypeEnum = z.enum(["Numerik", "Kualitatif"]);
export type LabResultTypeDTO = z.infer<typeof LabResultTypeEnum>;

export const LabStatusEnum = z.enum(["Aktif", "NonAktif"]);
export type LabStatusDTO = z.infer<typeof LabStatusEnum>;

const GenderEnum = z.enum(["L", "P", "LP"]);

const optStr = z.string().trim().optional().transform((v) => (v ? v : undefined));

// ── Rentang rujukan (numerik) ─────────────────────────────
export const RujukanRowInput = z.object({
  gender: GenderEnum.default("LP"),
  usiaMin: z.number().int().min(0).max(999).optional(),
  usiaMax: z.number().int().min(0).max(999).optional(),
  satuanUsia: z.enum(SATUAN_USIA).optional(),
  low: z.number(),
  high: z.number(),
  criticalLow: z.number().optional(),
  criticalHigh: z.number().optional(),
  keterangan: optStr,
}).superRefine((baris, ctx) => {
  const galat = galatRujukan(baris);
  if (galat) ctx.addIssue({ code: "custom", message: galat });
});
export type RujukanRowInput = z.infer<typeof RujukanRowInput>;

// ── Parameter (analit) ────────────────────────────────────
export const ParameterInput = z.object({
  nama: z.string().trim().min(1, "Nama parameter wajib").max(200),
  satuan: z.string().trim().max(40).optional(), // "" untuk kualitatif
  tipeHasil: LabResultTypeEnum.optional(),       // default Numerik di Service
  nilaiNormalText: optStr,                        // kualitatif
  rujukan: z.array(RujukanRowInput).optional(),
  criticalLow: z.number().nullish(),
  criticalHigh: z.number().nullish(),
  deltaAbsolute: z.number().nullish(),
  deltaPercent: z.number().nullish(),
  metode: optStr,
  urutan: z.number().int().min(0).optional(),
  loincCode: LoincCodeInput,
  loincDisplay: LoincDisplayInput,
});
export type ParameterInput = z.infer<typeof ParameterInput>;

// ── Create (POST /master/lab-test) ────────────────────────
export const CreateLabTestInput = z.object({
  nama: z.string().trim().min(1, "Nama tes wajib").max(300),
  kode: z.string().trim().max(30).optional(),
  kategori: LabKategoriEnum.optional(), // default Hematologi di Service
  spesimen: optStr,
  spesimenSnomed: SpesimenSnomedInput,
  metode: optStr,
  waktuTunggu: optStr,
  poct: z.boolean().optional(),
  batasTambahanJam: BatasTambahanInput,
  keterangan: optStr,
  status: LabStatusEnum.optional(), // default Aktif di Service
  loincCode: LoincCodeInput,
  loincDisplay: LoincDisplayInput,
  parameters: z.array(ParameterInput).optional(),
});
export type CreateLabTestInput = z.infer<typeof CreateLabTestInput>;

export const UpdateLabTestInput = z.object({
  nama: z.string().trim().min(1).max(300).optional(),
  kode: z.string().trim().max(30).optional(),
  kategori: LabKategoriEnum.optional(),
  spesimen: optStr,
  spesimenSnomed: SpesimenSnomedInput,
  metode: optStr,
  waktuTunggu: optStr,
  poct: z.boolean().optional(),
  batasTambahanJam: BatasTambahanInput,
  keterangan: optStr,
  status: LabStatusEnum.optional(),
  /** null/"" = kosongkan; undefined = tak diubah. */
  loincCode: LoincCodeInput,
  loincDisplay: LoincDisplayInput,
  parameters: z.array(ParameterInput).optional(),
});
export type UpdateLabTestInput = z.infer<typeof UpdateLabTestInput>;

// ── Query list (GET /master/lab-test) ─────────────────────
export const LabTestQuery = z.object({
  q: z.string().trim().optional(), // cari kode/nama
  kategori: LabKategoriEnum.optional(),
  status: z.enum(["Semua", "Aktif", "NonAktif"]).optional(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});
export type LabTestQuery = z.infer<typeof LabTestQuery>;

export const IdParam = z.object({ id: z.string().uuid() });
export type IdParam = z.infer<typeof IdParam>;

// ── DTO (response) — mirror LabTestRecord FE ──────────────
export interface LabRujukanDTO {
  gender: "L" | "P" | "LP";
  usiaMin?: number;
  usiaMax?: number;
  satuanUsia?: SatuanUsia;
  low: number;
  high: number;
  criticalLow?: number;
  criticalHigh?: number;
  keterangan?: string;
}

export interface LabParameterDTO {
  id: string;
  nama: string;
  satuan: string;
  tipeHasil: LabResultTypeDTO;
  nilaiNormalText?: string;
  rujukan: LabRujukanDTO[];
  criticalLow?: number | null;
  criticalHigh?: number | null;
  deltaAbsolute?: number | null;
  deltaPercent?: number | null;
  metode?: string;
  urutan: number;
  loincCode: string | null;
  loincDisplay: string | null;
}

export interface LabTestDTO {
  id: string;
  kode: string;
  nama: string;
  kategori: LabKategoriDTO;
  spesimen?: string;
  /** Kode SNOMED jenis spesimen (daftar SPESIMEN_SNOMED) — null = belum dipetakan. */
  spesimenSnomed: string | null;
  metode?: string;
  waktuTunggu?: string;
  poct: boolean;
  batasTambahanJam: number | null;
  keterangan?: string;
  status: LabStatusDTO;
  loincCode: string | null;
  loincDisplay: string | null;
  parameters: LabParameterDTO[];
}
