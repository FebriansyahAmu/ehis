/**
 * Helper utility untuk Import Excel/CSV katalog ICD — ICD-10 & ICD-9-CM (WHO) + ICD-10 IM &
 * ICD-9-CM IM (Kemenkes).
 *
 * Strategi (frontend-only):
 *   - CSV: parsing real via native FileReader + custom split (RFC 4180 minimal).
 *   - Excel (.xlsx/.xls): parsing real via SheetJS (`xlsx`, dynamic-import agar
 *     bundle ringan) — `XLSX.read(arrayBuffer) → sheet_to_json(header:1)`.
 *
 * Format berkas:
 *   - SatuSehat (WHO): CODE · DISPLAY · VERSION.
 *   - Kemenkes IM    : CODE · CODE2 · STR · SAB · validcode · accpdx · asterisk · im.
 * Field target: kode · nama (DISPLAY/STR) · version (VERSION/SAB) · kode2 · 4 flag IM ·
 * [namaInggris · chapter · blok · inaCbg]. Normalisasi kode ICD-9 & flag → normalisasiKode.ts.
 */

import type { IcdItem, IcdJenis } from "@/lib/master/icdMock";
import { defaultIcdVersion, isIcdDiagnosis, isIcdIm } from "@/lib/master/icdMock";
import { kodeSesuaiJenis } from "@/lib/schemas/master/icd";
import { JENIS_CFG, JENIS_LIST } from "../icdShared";
import {
  type RincianJenis,
  bacaFlag, berkasIcd9Rusak, jenisDariSab, kandidatKodeIcd9, tebakJenis,
} from "./normalisasiKode";

// ── File parsing types ───────────────────────────────────

export type FileMode = "csv" | "excel";

export interface ParsedFile {
  mode: FileMode;
  fileName: string;
  headers: string[];
  rows: string[][];           // raw data rows (excluding header)
  totalRows: number;
  truncated: boolean;         // dipertahankan utk kompat UI; selalu false (semua baris diproses)
}

// ── Column mapping ───────────────────────────────────────

/** Target field di IcdItem yang bisa di-map dari kolom Excel/CSV. */
export type IcdField =
  | "kode" | "nama" | "version"
  | "kode2" | "validCode" | "accPdx" | "asterisk" | "im"
  | "namaInggris" | "chapter" | "blok" | "inaCbg";

/** Field flag berkas Kemenkes IM. */
export type IcdFlagField = "validCode" | "accPdx" | "asterisk" | "im";
export const FLAG_FIELDS: IcdFlagField[] = ["validCode", "accPdx", "asterisk", "im"];

export interface IcdFieldDef {
  key: IcdField;
  label: string;
  required: boolean;
  hint: string;
  grup: "Inti" | "Kemenkes IM" | "Tambahan";
  /** Nama header persis (dinormalisasi: huruf kecil, tanpa spasi/tanda baca) — dicek dulu. */
  exact: string[];
  /** Pattern auto-match cadangan dari header (lowercase contains). */
  matchPatterns: string[];
}

export const ICD_FIELDS: IcdFieldDef[] = [
  // Inti — kode & display wajib; versi kosong → default per jenis.
  { key: "kode",        label: "Kode · CODE",          required: true,  grup: "Inti", hint: "Kode utama (A09, I21.0, 00.01)",            exact: ["code", "kode", "kodeicd", "icdcode", "icd"], matchPatterns: ["kode", "icd", "code"] },
  { key: "nama",        label: "Display · STR",        required: true,  grup: "Inti", hint: "Teks tampilan (DISPLAY SatuSehat / STR Kemenkes)", exact: ["display", "str", "nama", "deskripsi", "description", "name"], matchPatterns: ["display", "nama", "deskripsi", "title", "name", "desc"] },
  { key: "version",     label: "Versi · VERSION / SAB", required: false, grup: "Inti", hint: "Versi CodeSystem (ICD10_2010, ICD10_2010_IM) — kosong → default jenis", exact: ["version", "versi", "sab"], matchPatterns: ["version", "versi"] },
  // Berkas Kemenkes IM.
  { key: "kode2",       label: "CODE2 · tanpa titik",  required: false, grup: "Kemenkes IM", hint: "Kode tanpa titik (C431, 0001)",       exact: ["code2", "kode2"], matchPatterns: ["code2", "kode2"] },
  { key: "validCode",   label: "validcode",            required: false, grup: "Kemenkes IM", hint: "1 = boleh koding · 0 = judul kategori", exact: ["validcode", "valid"], matchPatterns: ["valid"] },
  { key: "accPdx",      label: "accpdx",               required: false, grup: "Kemenkes IM", hint: "Y = boleh jadi utama · N = tidak",      exact: ["accpdx", "pdx"], matchPatterns: ["accpdx", "pdx"] },
  { key: "asterisk",    label: "asterisk",             required: false, grup: "Kemenkes IM", hint: "1 = kode manifestasi (*)",              exact: ["asterisk"], matchPatterns: ["aster"] },
  { key: "im",          label: "im",                   required: false, grup: "Kemenkes IM", hint: "1 = kode khas Indonesia",               exact: ["im"], matchPatterns: [] },
  // Atribut tambahan — opsional.
  { key: "namaInggris", label: "Nama Alternatif", required: false, grup: "Tambahan", hint: "Terjemahan / nama lokal",          exact: [], matchPatterns: ["english", "inggris", "alternatif"] },
  { key: "chapter",     label: "Chapter",       required: false, grup: "Tambahan", hint: "Chapter (mis. I, IX, dll)",         exact: ["chapter", "bab"], matchPatterns: ["chapter", "bab", "group"] },
  { key: "blok",        label: "Blok",          required: false, grup: "Tambahan", hint: "Sub-blok dalam chapter (I20–I25)",   exact: ["blok", "block"], matchPatterns: ["blok", "block"] },
  { key: "inaCbg",      label: "INA-CBG",       required: false, grup: "Tambahan", hint: "Mapping INA-CBG (untuk klaim BPJS)", exact: ["inacbg", "cbg"], matchPatterns: ["cbg"] },
];

/** Map column-index → IcdField (atau null untuk skip). */
export type ColumnMapping = Record<number, IcdField | null>;

const normHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Auto-detect mapping dari header. Dua lintasan, tiap field dipakai SEKALI:
 *   1. nama header persis (CODE2 → kode2, validcode → validCode — bukan "kode" karena
 *      sama-sama mengandung "code");
 *   2. pola "mengandung" untuk header yang tersisa.
 */
export function autoDetectMapping(headers: string[]): ColumnMapping {
  const map: ColumnMapping = {};
  const dipakai = new Set<IcdField>();
  headers.forEach((h, idx) => {
    const n = normHeader(h);
    const f = ICD_FIELDS.find((d) => !dipakai.has(d.key) && d.exact.includes(n));
    map[idx] = f ? f.key : null;
    if (f) dipakai.add(f.key);
  });
  headers.forEach((h, idx) => {
    if (map[idx]) return;
    const lower = h.toLowerCase().trim();
    const f = ICD_FIELDS.find((d) => !dipakai.has(d.key) && d.matchPatterns.some((p) => lower.includes(p)));
    if (f) {
      map[idx] = f.key;
      dipakai.add(f.key);
    }
  });
  return map;
}

/** Field wajib yang belum ter-map. */
export function fieldWajibKurang(mapping: ColumnMapping): IcdFieldDef[] {
  const terpakai = new Set(Object.values(mapping));
  return ICD_FIELDS.filter((f) => f.required && !terpakai.has(f.key));
}

/** Index kolom untuk field (atau undefined). */
function kolomField(mapping: ColumnMapping, field: IcdField): number | undefined {
  const e = Object.entries(mapping).find(([, v]) => v === field);
  return e ? Number(e[0]) : undefined;
}

export interface TebakanBerkas {
  jenis: IcdJenis;
  alasan: string;
  /** Berkas campuran: tiap jenis + jumlah barisnya (≥ 2 entri). */
  rincian?: RincianJenis[];
  /** Baris tanpa SAB yang dikenali (dipisah menurut bentuk kode). */
  tanpaSab?: number;
}

/**
 * Tebak jenis berkas: dari kolom VERSION/SAB (ICD10_2010_IM …) bila ter-map — seluruh baris,
 * agar berkas campuran ICD-9 IM + ICD-10 IM terdeteksi; bila tidak, dari keberadaan kolom IM
 * (validcode/accpdx/…) + bentuk kode (huruf depan = diagnosis).
 */
export function tebakJenisBerkas(rows: string[][], mapping: ColumnMapping): TebakanBerkas | null {
  const iVer = kolomField(mapping, "version");
  if (iVer !== undefined) {
    const t = tebakJenis(rows.map((r) => r[iVer] ?? ""));
    if (t && t.rincian.length > 1) {
      return { jenis: t.jenis, alasan: "kolom SAB berisi lebih dari satu jenis", rincian: t.rincian, tanpaSab: t.tanpaSab };
    }
    if (t) return { jenis: t.jenis, alasan: `kolom SAB/VERSION berisi "${t.sab}"` };
  }
  const sampel = rows.slice(0, 300);
  const iKode = kolomField(mapping, "kode");
  const adaKolomIm = FLAG_FIELDS.some((f) => kolomField(mapping, f) !== undefined);
  if (iKode === undefined || !adaKolomIm) return null;
  const kode = sampel.map((r) => (r[iKode] ?? "").trim()).filter(Boolean);
  if (kode.length === 0) return null;
  const huruf = kode.filter((k) => /^[A-Za-z]/.test(k)).length;
  return {
    jenis: huruf > kode.length / 2 ? "ICD-10-IM" : "ICD-9-IM",
    alasan: "berkas membawa kolom validcode/accpdx/asterisk/im",
  };
}

// ── CSV parsing (native) ─────────────────────────────────

/** Parse CSV file content. Support comma/semicolon delimiter + simple quote handling. */
export function parseCsvContent(content: string): { headers: string[]; rows: string[][] } {
  const text = content.replace(/^﻿/, ""); // strip BOM
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  const delimiter = detectDelimiter(lines[0]);
  const parseLine = (line: string): string[] => {
    const cells: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inQuotes) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') inQuotes = false;
        else cur += c;
      } else {
        if (c === '"') inQuotes = true;
        else if (c === delimiter) { cells.push(cur.trim()); cur = ""; }
        else cur += c;
      }
    }
    cells.push(cur.trim());
    return cells;
  };

  const [headerLine, ...dataLines] = lines;
  const headers = parseLine(headerLine);
  const rows = dataLines.map(parseLine);
  return { headers, rows };
}

function detectDelimiter(line: string): string {
  const commaCount = (line.match(/,/g) ?? []).length;
  const semiCount  = (line.match(/;/g) ?? []).length;
  const tabCount   = (line.match(/\t/g) ?? []).length;
  if (tabCount > commaCount && tabCount > semiCount) return "\t";
  if (semiCount > commaCount) return ";";
  return ",";
}

// ── Excel parsing (SheetJS, real) ────────────────────────

/**
 * Parse file Excel (.xlsx/.xls) → headers + rows (semua sel jadi string).
 * Membaca sheet PERTAMA. `header:1` → matriks baris; baris-1 = header.
 * `xlsx` di-dynamic-import supaya hanya ter-load saat user benar-benar
 * meng-import Excel (bundle awal tetap ringan).
 */
export async function parseExcelFile(file: File): Promise<{ headers: string[]; rows: string[][] }> {
  const XLSX = await import("xlsx");
  const buf = await readFileAsArrayBuffer(file);
  const wb = XLSX.read(buf, { type: "array" });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return { headers: [], rows: [] };

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName], {
    header: 1,
    defval: "",
    blankrows: false,
  });
  if (matrix.length === 0) return { headers: [], rows: [] };

  const toStr = (v: unknown): string => (v === null || v === undefined ? "" : String(v).trim());
  const [headerRow, ...dataRows] = matrix;
  const headers = (headerRow as unknown[]).map(toStr);
  const rows = dataRows
    .map((r) => (r as unknown[]).map(toStr))
    .filter((r) => r.some((c) => c !== "")); // buang baris kosong total
  return { headers, rows };
}

// ── Validasi + bangun IcdItem ────────────────────────────

export interface ValidationSummary {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;       // kode sudah ada di existing items / berulang di berkas
  errors: Array<{ rowIdx: number; reason: string }>;
  duplicates: Array<{ rowIdx: number; kode: string }>;
  acceptedItems: IcdItem[];    // siap commit
  /** Kode ICD-9 yang dipulihkan dari format angka Excel (0,01 → 00.01). */
  dipulihkan: number;
  contohPulih: Array<{ asli: string; kode: string }>;
  /** Berkas membawa kolom atribut Kemenkes IM (CODE2/flag) yang ter-map. */
  bawaAtributIm: boolean;
  /** Berkas campuran (SAB > 1 jenis): tiap baris masuk ke jenis dari SAB-nya sendiri. */
  campuran: boolean;
  /** Jumlah kode diterima per jenis tujuan. */
  perJenis: Partial<Record<IcdJenis, number>>;
}

const LABEL_FLAG: Record<IcdFlagField, string> = {
  validCode: "validcode",
  accPdx: "accpdx",
  asterisk: "asterisk",
  im: "im",
};

const kunciKode = (j: IcdJenis, kode: string) => `${j}|${kode.toUpperCase()}`;

export function validateImport(
  rows: string[][],
  mapping: ColumnMapping,
  jenis: IcdJenis,
  existingItems: IcdItem[],
): ValidationSummary {
  const existingKodes = new Set(existingItems.map((i) => kunciKode(i.jenis, i.kode)));
  // Indeks kolom per field dihitung sekali (berkas bisa puluhan ribu baris).
  const indeks = new Map<IcdField, number>();
  for (const [i, fld] of Object.entries(mapping)) if (fld && !indeks.has(fld)) indeks.set(fld, Number(i));
  const ambil = (row: string[], field: IcdField): string => {
    const idx = indeks.get(field);
    return idx === undefined ? "" : (row[idx] ?? "").trim();
  };

  // Jenis per baris. Berkas campuran (SAB berisi > 1 jenis, mis. ICD9CM_2010_IM + ICD10_2010_IM)
  // → tiap baris ke jenis SAB-nya; SAB kosong/tak dikenal → menurut pola kode dalam kelompok
  // target (WHO/IM): pola ICD-10 (huruf lalu angka: A09, C43.1) = diagnosis, selainnya prosedur
  // (00.01, juga kode khas IM seperti KND0101). Berkas satu jenis → semua ke jenis target
  // (pilihan pengguna dihormati, catatan ketidakcocokan ada di UI).
  const sabBaris = indeks.has("version") ? rows.map((r) => jenisDariSab(ambil(r, "version"))) : [];
  const campuran = new Set(sabBaris.filter((j): j is IcdJenis => j !== null)).size > 1;
  const imTarget = isIcdIm(jenis);
  const jenisDariBentuk = (kode: string): IcdJenis =>
    /^[A-Za-z]\d/.test(kode) ? (imTarget ? "ICD-10-IM" : "ICD-10") : imTarget ? "ICD-9-IM" : "ICD-9";
  const jenisBaris = (idx: number): IcdJenis =>
    campuran ? sabBaris[idx] ?? jenisDariBentuk(ambil(rows[idx], "kode")) : jenis;

  const iKode = indeks.get("kode");
  // Pemulihan ICD-9 hanya untuk berkas yang memang rusak format angka (lihat normalisasiKode),
  // dinilai dari baris prosedur saja.
  const rusak =
    iKode !== undefined &&
    berkasIcd9Rusak(rows.filter((_, i) => !isIcdDiagnosis(jenisBaris(i))).map((r) => r[iKode] ?? ""));
  const flagTerpeta = FLAG_FIELDS.filter((f) => indeks.has(f));

  const summary: ValidationSummary = {
    totalRows: rows.length,
    validRows: 0,
    invalidRows: 0,
    duplicateRows: 0,
    errors: [],
    duplicates: [],
    acceptedItems: [],
    dipulihkan: 0,
    contohPulih: [],
    bawaAtributIm: flagTerpeta.length > 0 || indeks.has("kode2"),
    campuran,
    perJenis: {},
  };

  const seenInBatch = new Set<string>(); // kunci jenis|kode

  rows.forEach((row, idx) => {
    const jenisRow = jenisBaris(idx);
    const prosedur = !isIcdDiagnosis(jenisRow);
    const kodeMentah = ambil(row, "kode");
    const nama = ambil(row, "nama");
    const kode2Mentah = ambil(row, "kode2");
    if (!kodeMentah) {
      summary.invalidRows++;
      summary.errors.push({ rowIdx: idx, reason: "Kode (CODE) kosong" });
      return;
    }
    if (!nama) {
      summary.invalidRows++;
      summary.errors.push({ rowIdx: idx, reason: "Display (DISPLAY/STR) kosong" });
      return;
    }

    // Katalog WHO: bentuk kode harus cocok (ICD-10 = huruf depan, ICD-9 = angka depan) — cegah
    // ICD-10 masuk katalog ICD-9 atau sebaliknya. Jenis IM tidak dibatasi (kode khas Kemenkes).
    if (!kodeSesuaiJenis(jenisRow, kodeMentah)) {
      summary.invalidRows++;
      summary.errors.push({
        rowIdx: idx,
        reason: `Kode "${kodeMentah}" bukan bentuk ${JENIS_CFG[jenisRow].short} (${prosedur ? "prosedur diawali angka" : "diagnosis diawali huruf"})`,
      });
      return;
    }

    // Kode: ICD-9 dipulihkan (kandidat pertama yang belum dipakai di berkas — urutan induk →
    // anak memecah "00" vs "00.0"); ICD-10 cukup dirapikan huruf besar.
    let kode: string;
    if (prosedur) {
      const kandidat = kandidatKodeIcd9(kodeMentah, kode2Mentah || undefined, rusak);
      kode = kandidat.find((k) => !seenInBatch.has(kunciKode(jenisRow, k))) ?? kandidat[0];
    } else {
      kode = kodeMentah.toUpperCase();
    }
    if (kode !== kodeMentah) {
      summary.dipulihkan++;
      if (summary.contohPulih.length < 4) summary.contohPulih.push({ asli: kodeMentah, kode });
    }

    // Flag IM — nilai tak dikenal = galat baris (jangan menebak).
    const flag: Partial<Record<IcdFlagField, boolean>> = {};
    for (const f of flagTerpeta) {
      const mentah = ambil(row, f);
      const v = bacaFlag(mentah);
      if (v === null) {
        summary.invalidRows++;
        summary.errors.push({ rowIdx: idx, reason: `Nilai ${LABEL_FLAG[f]} tidak dikenal: "${mentah}"` });
        return;
      }
      if (v !== undefined) flag[f] = v;
    }

    const kunci = kunciKode(jenisRow, kode);
    if (existingKodes.has(kunci) || seenInBatch.has(kunci)) {
      summary.duplicateRows++;
      summary.duplicates.push({ rowIdx: idx, kode });
      return;
    }
    seenInBatch.add(kunci);

    // CODE2: ICD-9 berkas rusak → turunkan dari kode pulih (CODE2 angka ikut kehilangan nol);
    // selain itu pakai CODE2 berkas; jenis IM tanpa CODE2 → turunkan (berkas IM selalu punya).
    const kode2Turunan = kode.replace(/\./g, "").toUpperCase();
    const kode2 =
      rusak && prosedur ? kode2Turunan
      : kode2Mentah ? kode2Mentah.toUpperCase()
      : isIcdIm(jenisRow) ? kode2Turunan
      : undefined;

    summary.validRows++;
    summary.perJenis[jenisRow] = (summary.perJenis[jenisRow] ?? 0) + 1;
    summary.acceptedItems.push({
      id: `icd-imp-${idx}`,
      jenis: jenisRow,
      kode,
      nama,
      // VERSION/SAB kosong → versi default jenis (bukan gagal).
      version: ambil(row, "version") || defaultIcdVersion(jenisRow),
      namaInggris: ambil(row, "namaInggris") || undefined,
      chapter: ambil(row, "chapter") || undefined,
      blok: ambil(row, "blok") || undefined,
      inaCbg: ambil(row, "inaCbg") || undefined,
      kode2,
      ...flag,
      status: "Aktif",
    });
  });

  return summary;
}

/** "ICD-10 IM" atau, untuk berkas campuran, "ICD-9 IM + ICD-10 IM" (urutan pemilih jenis). */
export function labelTujuan(summary: ValidationSummary | null, jenis: IcdJenis): string {
  if (!summary?.campuran) return JENIS_CFG[jenis].short;
  const ada = JENIS_LIST.filter((j) => (summary.perJenis[j] ?? 0) > 0);
  return ada.length > 0 ? ada.map((j) => JENIS_CFG[j].short).join(" + ") : JENIS_CFG[jenis].short;
}

// ── File reading utilities ───────────────────────────────

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("File read error"));
    reader.readAsText(file, "utf-8");
  });
}

export function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error("File read error"));
    reader.readAsArrayBuffer(file);
  });
}

/** Tentukan mode parsing dari ekstensi file. */
export function detectFileMode(file: File): FileMode | "unsupported" {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv")) return "csv";
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) return "excel";
  return "unsupported";
}
