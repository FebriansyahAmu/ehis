/**
 * Galat konektor E-Klaim — klasifikasi C-E1 menentukan PERILAKU, bukan hanya pesan:
 *   konfigurasi → hentikan, beri tahu admin, tidak retry · transport → retry terbatas (≤2) ·
 *   duplikat → tawarkan adopsi · data/tahap/grouping/program/koding_inacbg → kembalikan ke pengguna ·
 *   lain → catat & tampilkan pesan asli.
 * Galat bisnis E-Klaim = jalur NORMAL (Result), bukan exception (EKL-R10).
 *
 * Modul ini tanpa `server-only` (tidak ada rahasia) agar tipe/kelas bisa dipakai uji unit.
 */

import type { KelasGalat } from "@/lib/schemas/eklaim/klaim";

/** Konfigurasi server salah/kurang (env, kunci, URL). Fail-loud. */
export class EklaimConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EklaimConfigError";
  }
}

interface InfoGalat {
  kelas: KelasGalat;
  /** Pesan Bahasa Indonesia untuk pengguna (pesan asli E-Klaim tetap disimpan di audit/galat). */
  pesan: string;
}

/**
 * Katalog kode yang sudah dipastikan (manual 5.10.x + EKLAIM-WS-CONTRACTS C-E1). Kode lain tetap
 * diterima dengan kelas "lain" dan pesan asli dari server.
 */
export const KATALOG_GALAT: Readonly<Record<string, InfoGalat>> = {
  E2003: { kelas: "duplikat", pesan: "Nomor SEP sudah terdaftar sebagai klaim di E-Klaim" },
  E2004: { kelas: "data", pesan: "Nomor SEP tidak ditemukan di E-Klaim" },
  E2005: { kelas: "data", pesan: "NIK koder kosong" },
  E2006: { kelas: "data", pesan: "NIK koder tidak terdaftar di E-Klaim — daftarkan NIK di aplikasi E-Klaim (Setup → Pengguna)" },
  E2007: { kelas: "duplikat", pesan: "Klaim untuk pasien dan tanggal ini sudah ada di E-Klaim" },
  E2009: { kelas: "tahap", pesan: "Klaim sudah final di E-Klaim — buka final klaim dulu untuk mengubah" },
  E2011: { kelas: "tahap", pesan: "Klaim tidak bisa diubah pada tahap ini" },
  E2012: { kelas: "data", pesan: "Format tanggal tidak valid" },
  E2013: { kelas: "data", pesan: "Lama rawat ICU melebihi lama rawat" },
  E2014: { kelas: "konfigurasi", pesan: "Kode tarif RS tidak valid — periksa konfigurasi kode tarif" },
  E2016: { kelas: "grouping", pesan: "Hasil grouping tidak valid" },
  E2017: { kelas: "grouping", pesan: "Klaim belum di-grouping" },
  E2029: { kelas: "transport", pesan: "E-Klaim gagal tersambung ke pusat data — pengiriman diulang nanti" },
  E2031: { kelas: "konfigurasi", pesan: "Kunci enkripsi EHIS tidak cocok dengan E-Klaim" },
  E2032: { kelas: "data", pesan: "Naik kelas lebih dari satu tingkat tidak diperbolehkan" },
  E2033: { kelas: "data", pesan: "Kode penjamin (payor) tidak valid" },
  E2038: { kelas: "tahap", pesan: "Klaim tidak bisa dihapus karena sudah diproses" },
  E2039: { kelas: "tahap", pesan: "Klaim tidak bisa dibuka (re-edit) karena sudah terkirim" },
  E2051: { kelas: "data", pesan: "Kode penjamin (payor) tidak valid" },
  E2062: { kelas: "data", pesan: "Lama rawat naik kelas melebihi lama rawat" },
  E2063: { kelas: "grouping", pesan: "Final klaim gagal — hasil grouper tidak valid" },
  E2064: { kelas: "data", pesan: "Pembayar naik kelas belum diisi" },
  E2065: { kelas: "data", pesan: "Peserta hak kelas 3 tidak boleh naik kelas" },
  E2066: { kelas: "program", pesan: "Diagnosa TB wajib validasi No. Register SITB sebelum final" },
  E2099: { kelas: "lain", pesan: "Galat E-Klaim" },
  E2101: { kelas: "koding_inacbg", pesan: "Kode IM tidak berlaku di INA-CBG — ganti kode sesudah import" },
};

/** Galat terstruktur satu panggilan (sesudah retry habis). */
export type EklaimError =
  | {
      /** Server E-Klaim menjawab `metadata.code ≠ 200`. */
      jenis: "bisnis";
      kode: string;
      kelas: KelasGalat;
      pesan: string;
      /** Pesan asli dari E-Klaim (aman — tanpa payload). */
      pesanAsli: string;
      /** Daftar klaim duplikat (E2003/E2007). */
      duplikat?: unknown[];
    }
  | { jenis: "transport"; kode: "TIMEOUT" | "JARINGAN" | "HTTP" | "CIRCUIT_OPEN"; kelas: "transport"; pesan: string }
  | { jenis: "konfigurasi"; kode: "SIGNATURE_NOT_MATCH" | "KUNCI" | "URL" | "FORMAT"; kelas: "konfigurasi"; pesan: string }
  | {
      /** Respons sah secara kriptografi tetapi bentuknya tidak sesuai kontrak Zod (EKL-R6). */
      jenis: "kontrak";
      kode: "KONTRAK";
      kelas: "lain";
      pesan: string;
    };

export function galatBisnis(kode: string, pesanAsli: string, duplikat?: unknown[]): EklaimError {
  const info = KATALOG_GALAT[kode];
  return {
    jenis: "bisnis",
    kode,
    kelas: info?.kelas ?? "lain",
    pesan: info ? info.pesan : pesanAsli || `Galat E-Klaim ${kode}`,
    pesanAsli,
    ...(duplikat ? { duplikat } : {}),
  };
}

/** Galat yang boleh di-retry konektor (EKL-R10): transport + E2029. */
export function bolehRetry(e: EklaimError): boolean {
  if (e.jenis === "transport") return e.kode !== "CIRCUIT_OPEN";
  return e.jenis === "bisnis" && e.kode === "E2029";
}
