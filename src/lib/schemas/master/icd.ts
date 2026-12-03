// Zod input + DTO — Master Referensi ICD-10 & ICD-9-CM (WHO) + ICD-10 IM & ICD-9-CM IM
// (Kemenkes, dasar koding iDRG) — schema "master".
// Inti = CODE · DISPLAY · VERSION (unduhan SatuSehat); atribut lain opsional. Berkas IM
// menambah CODE2 + 4 flag (validcode · accpdx · asterisk · im).
// DTO mirror IcdItem (FE: components/master/icd) → zero-refactor saat wiring.
// Vocab FE ("ICD-10"/"Aktif") ⇄ DB (ICD_10/active) dipetakan di Service.

import { z } from "zod";

// ── Vocab terkontrol (FE-facing) ─────────────────────────────────────────────
export const IcdJenisEnum = z.enum(["ICD-10", "ICD-9", "ICD-10-IM", "ICD-9-IM"]);
export type IcdJenisDTO = z.infer<typeof IcdJenisEnum>;

export const IcdStatusEnum = z.enum(["Aktif", "Non_Aktif"]);
export type IcdStatusDTO = z.infer<typeof IcdStatusEnum>;

// String opsional (kosong/whitespace → undefined).
const optStr = z.string().trim().optional().transform((v) => (v ? v : undefined));
// Flag berkas Kemenkes IM. undefined = tak diubah/tak dibawa · null = kosongkan (PATCH).
const optFlag = z.boolean().nullable().optional();

// Versi default CodeSystem per jenis (= nilai SAB berkas Kemenkes) — fallback bila kolom
// VERSION/SAB kosong saat import.
export const DEFAULT_ICD_VERSION: Record<IcdJenisDTO, string> = {
  "ICD-10": "ICD10_2010",
  "ICD-9": "ICD9CM_2010",
  "ICD-10-IM": "ICD10_2010_IM",
  "ICD-9-IM": "ICD9CM_2010_IM",
};

/**
 * Bentuk kode per jenis — HANYA untuk katalog WHO: ICD-10 diawali huruf, ICD-9-CM diawali angka
 * (berlaku 100% di data SatuSehat). Jenis IM TIDAK dibatasi: Kemenkes menambah kode khas
 * Indonesia yang keluar dari pola WHO (mis. ICD-9 IM `KND0101` radiofarmaka kedokteran nuklir,
 * im = 1) — untuk IM, kolom SAB berkas yang menentukan jenis. Dipakai import (klien) +
 * create/update/import (server).
 */
export function kodeSesuaiJenis(jenis: IcdJenisDTO, kode: string): boolean {
  const k = kode.trim();
  if (jenis === "ICD-10") return /^[A-Za-z]/.test(k);
  if (jenis === "ICD-9") return /^\d/.test(k);
  return true;
}

/** Atribut berkas Kemenkes (CODE2 + flag) — dipakai create/update/import. */
const AtributKemenkes = {
  kode2: z.string().trim().max(20).optional().transform((v) => (v ? v : undefined)),
  validCode: optFlag,
  accPdx: optFlag,
  asterisk: optFlag,
  im: optFlag,
};

// ── Create (POST /master/icd) ────────────────────────────────────────────────
export const CreateIcdInput = z.object({
  jenis: IcdJenisEnum,
  kode: z.string().trim().min(1, "Kode wajib").max(20),
  nama: z.string().trim().min(1, "Display wajib").max(500), // DISPLAY
  version: z.string().trim().min(1, "Versi wajib").max(50), // VERSION
  namaInggris: optStr,
  chapter: optStr,
  blok: optStr,
  inaCbg: optStr,
  ...AtributKemenkes,
  status: IcdStatusEnum.optional(), // default Aktif di Service
});
export type CreateIcdInput = z.infer<typeof CreateIcdInput>;

// ── Update (PATCH /master/icd/:id) — parsial; jenis tak diubah (jaga natural key) ─
export const UpdateIcdInput = z.object({
  kode: z.string().trim().min(1).max(20).optional(),
  nama: z.string().trim().min(1).max(500).optional(),
  version: z.string().trim().min(1).max(50).optional(),
  namaInggris: optStr,
  chapter: optStr,
  blok: optStr,
  inaCbg: optStr,
  ...AtributKemenkes,
  status: IcdStatusEnum.optional(),
});
export type UpdateIcdInput = z.infer<typeof UpdateIcdInput>;

// ── Bulk import (POST /master/icd/import) ────────────────────────────────────
// Satu request = satu jenis. Klien kirim baris hasil parse (Excel/CSV); BE dedup via
// unique (jenis,kode) + createMany skipDuplicates. Batas per-request: cegah payload liar.
export const IMPORT_MAX = 25000;

export const IcdImportRow = z.object({
  kode: z.string().trim().min(1).max(20),
  display: z.string().trim().min(1).max(500),
  version: z.string().trim().max(50).optional(), // kosong → fallback DEFAULT_ICD_VERSION
  namaInggris: optStr,
  chapter: optStr,
  blok: optStr,
  inaCbg: optStr,
  ...AtributKemenkes,
});
export type IcdImportRow = z.infer<typeof IcdImportRow>;

export const ImportIcdInput = z.object({
  jenis: IcdJenisEnum,
  items: z.array(IcdImportRow).min(1, "Tidak ada baris").max(IMPORT_MAX, `Maksimal ${IMPORT_MAX} baris per request`),
});
export type ImportIcdInput = z.infer<typeof ImportIcdInput>;

export interface ImportIcdResult {
  received: number; // total baris diterima
  inserted: number; // baru tersimpan
  skipped: number;  // dilewati (kode sudah ada untuk jenis tsb.)
}

// ── Query list (GET /master/icd) ─────────────────────────────────────────────
/** Kategori lintas sumber: Diagnosis = ICD-10 + ICD-10 IM · Prosedur = ICD-9 + ICD-9 IM. */
export const IcdKategoriEnum = z.enum(["Diagnosis", "Prosedur"]);
export type IcdKategoriDTO = z.infer<typeof IcdKategoriEnum>;

export const JENIS_PER_KATEGORI: Record<IcdKategoriDTO, readonly IcdJenisDTO[]> = {
  Diagnosis: ["ICD-10", "ICD-10-IM"],
  Prosedur: ["ICD-9", "ICD-9-IM"],
};

/** true = kode katalog IM Kemenkes (ICD-10 IM / ICD-9 IM). */
export const isJenisIm = (j: IcdJenisDTO): boolean => j === "ICD-10-IM" || j === "ICD-9-IM";

export const IcdQuery = z.object({
  jenis: IcdJenisEnum.optional(),
  // Tanpa `jenis`: kode WHO + IM satu kategori sekaligus (kode sama berurutan, WHO lebih dulu).
  kategori: IcdKategoriEnum.optional(),
  q: z.string().trim().optional(),                       // cari kode, CODE2, atau display
  status: z.enum(["Semua", "Aktif", "Non_Aktif"]).optional(),
  cursor: z.string().uuid().optional(),                  // id baris terakhir halaman sebelumnya
  limit: z.coerce.number().int().min(1).max(200).optional(),
});
export type IcdQuery = z.infer<typeof IcdQuery>;

export const IdParam = z.object({ id: z.string().uuid() });
export type IdParam = z.infer<typeof IdParam>;

// ── DTO (response) — mirror IcdItem FE ───────────────────────────────────────
export interface IcdDTO {
  id: string;
  jenis: IcdJenisDTO;
  kode: string;     // CODE
  nama: string;     // DISPLAY
  version: string;  // VERSION
  namaInggris?: string;
  chapter?: string;
  blok?: string;
  inaCbg?: string;
  // Atribut berkas Kemenkes (IM) — absen bila tak dibawa sumber
  kode2?: string;
  validCode?: boolean;
  accPdx?: boolean;
  asterisk?: boolean;
  im?: boolean;
  status: IcdStatusDTO;
}
