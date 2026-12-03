/**
 * Normalisasi nilai berkas ICD (SatuSehat / Kemenkes IM) sebelum diimpor.
 *
 * 1. Kode ICD-9-CM rusak format angka Excel. Berkas Kemenkes IM yang dibuka/disimpan ulang di
 *    Excel menyimpan CODE & CODE2 sebagai ANGKA: "00.01" → 0,01 · "00.10" → 0,1 · CODE2
 *    "0001" → 1. Nol di depan & nol di belakang koma hilang. Kode dipulihkan ke bentuk baku
 *    ICD-9-CM (2 digit, opsional titik + 1–2 digit) dengan bantuan CODE2 bila ada.
 *    Sisa ambiguitas murni ("00" vs "00.0": keduanya 0 / 0) diselesaikan pemanggil dengan
 *    urutan berkas — kandidat terpendek dulu, lalu kandidat berikutnya untuk baris kedua
 *    (berkas ICD selalu urut induk → anak).
 * 2. Flag berkas IM (validcode/asterisk/im = 1/0, accpdx = Y/N).
 * 3. Tebak jenis katalog dari kolom SAB/VERSION (ICD10_2010_IM → ICD-10 IM).
 */

import type { IcdJenis } from "@/lib/master/icdMock";

// ── 1. Pemulihan kode ICD-9-CM ───────────────────────────

/** Bentuk baku ICD-9-CM: 2 digit + opsional titik + 1–2 digit (00, 00.0, 00.01, 89.52). */
const ICD9_BAKU = /^\d{2}(?:\.\d{1,2})?$/;
/** Kode yang tampak berasal dari angka Excel: 1–2 digit + opsional pemisah desimal (titik/koma). */
const ICD9_ANGKA = /^\d{1,2}(?:[.,]\d+)?$/;

/**
 * Berkas ICD-9 rusak format angka bila ada CODE berbentuk angka yang tak baku (0,01 · 0 · 1.2).
 * Hanya berkas rusak yang dipulihkan — berkas teks yang rapi tidak diutak-atik sama sekali
 * (mencegah kode "dikarang" dari duplikat sungguhan).
 */
export function berkasIcd9Rusak(kode: string[]): boolean {
  return kode.some((k) => {
    const v = k.trim();
    return ICD9_ANGKA.test(v) && !ICD9_BAKU.test(v);
  });
}

/**
 * Kandidat kode baku ICD-9-CM dari CODE (dan CODE2 bila ada), urut terpendek dulu. Berkas
 * tidak rusak atau kode bukan angka → satu kandidat = kode apa adanya.
 */
export function kandidatKodeIcd9(kodeMentah: string, kode2Mentah: string | undefined, berkasRusak: boolean): string[] {
  const kode = kodeMentah.trim();
  if (!berkasRusak || !ICD9_ANGKA.test(kode)) return [kode];

  let [bulat, pecahan = ""] = kode.replace(",", ".").split(".");
  if (pecahan.length > 2) {
    // Derau titik mengambang (0.30000000000000004) → bulatkan 2 desimal, buang nol belakang.
    [bulat, pecahan = ""] = Number(`${bulat}.${pecahan}`).toFixed(2).split(".");
    pecahan = pecahan.replace(/0+$/, "");
  }
  const depan = bulat.padStart(2, "0");

  const semua: string[] = [];
  for (let n = pecahan.length; n <= 2; n++) {
    semua.push(n === 0 ? depan : `${depan}.${pecahan.padEnd(n, "0")}`);
  }

  // CODE2 (kode tanpa titik, mungkin juga kehilangan nol depan) menyaring kandidat yang cocok.
  const kode2 = (kode2Mentah ?? "").trim();
  if (/^\d+$/.test(kode2)) {
    const cocok = semua.filter((k) => Number(k.replace(".", "")) === Number(kode2));
    if (cocok.length > 0) return cocok;
  }
  return semua;
}

// ── 2. Flag berkas Kemenkes IM ───────────────────────────

const BENAR = new Set(["1", "y", "ya", "yes", "true", "t"]);
const SALAH = new Set(["0", "n", "tidak", "no", "false", "f"]);

/**
 * Nilai flag (validcode/asterisk/im = 1/0, accpdx = Y/N).
 * "" → undefined (tak dibawa) · nilai tak dikenal → null (dilaporkan sebagai galat baris).
 */
export function bacaFlag(mentah: string): boolean | undefined | null {
  const v = mentah.trim().toLowerCase();
  if (v === "") return undefined;
  if (BENAR.has(v)) return true;
  if (SALAH.has(v)) return false;
  return null;
}

// ── 3. Tebak jenis dari SAB / VERSION ────────────────────

/** Jenis dari satu nilai SAB/VERSION (ICD10_2010, ICD9CM_2010_IM, …). null = tak dikenali. */
export function jenisDariSab(sab: string): IcdJenis | null {
  const v = sab.trim().toUpperCase().replace(/[\s-]/g, "_");
  if (!v) return null;
  const im = /(^|_)IM$/.test(v) || v.includes("_IM_");
  if (v.startsWith("ICD10")) return im ? "ICD-10-IM" : "ICD-10";
  if (v.startsWith("ICD9")) return im ? "ICD-9-IM" : "ICD-9";
  return null;
}

export interface RincianJenis {
  jenis: IcdJenis;
  /** Jumlah baris dengan SAB/VERSION jenis ini. */
  n: number;
  /** Contoh nilai SAB (ICD9CM_2010_IM). */
  sab: string;
}

export interface HasilTebakJenis {
  /** Jenis terbanyak. */
  jenis: IcdJenis;
  sab: string;
  /** Semua jenis yang dikenali, terbanyak dulu. > 1 entri = berkas campuran (ICD-9 IM + ICD-10 IM). */
  rincian: RincianJenis[];
  /** Baris dengan SAB/VERSION kosong atau tak dikenali. */
  tanpaSab: number;
}

/**
 * Tebak jenis berkas dari SEMUA nilai SAB/VERSION (berkas Kemenkes bisa menggabungkan ICD-9 IM
 * & ICD-10 IM, urut per jenis — sampel baris awal saja akan buta pada jenis kedua). null bila
 * tak satu pun nilai dikenali — pemanggil tetap memakai jenis pilihan pengguna.
 */
export function tebakJenis(nilaiSab: string[]): HasilTebakJenis | null {
  const hitung = new Map<IcdJenis, RincianJenis>();
  let tanpaSab = 0;
  for (const s of nilaiSab) {
    const j = jenisDariSab(s);
    if (!j) {
      tanpaSab++;
      continue;
    }
    const h = hitung.get(j);
    if (h) h.n++;
    else hitung.set(j, { jenis: j, n: 1, sab: s.trim() });
  }
  const rincian = [...hitung.values()].sort((a, b) => b.n - a.n);
  if (rincian.length === 0) return null;
  return { jenis: rincian[0].jenis, sab: rincian[0].sab, rincian, tanpaSab };
}
