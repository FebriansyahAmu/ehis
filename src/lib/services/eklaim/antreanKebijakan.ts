/**
 * Kebijakan antrean kirim E-Klaim (EG-33) — MURNI (tanpa DB/jaringan) agar bisa diuji unit.
 *
 * Menentukan nasib satu entri sesudah satu percobaan `send_claim_individual`:
 *   • transport / E2029 → diulang dengan jeda bertambah (1 · 2 · 4 … menit, maks 60) sampai batas, lalu ditahan.
 *     Jawaban mungkin hilang di jalan → percobaan berikutnya baca `get_claim_data` dulu (anti kirim ganda).
 *   • sirkuit terbuka → tunggu tanpa menghitung percobaan (bukan kesalahan klaim ini).
 *   • konfigurasi (kunci/URL/signature) → ditahan, dan tick dihentikan: klaim lain pasti gagal sama.
 *     Kecuali MODE (klaim dibuat di instance E-Klaim lain) → gagal untuk klaim itu saja.
 *   • kontrak (bentuk respons tak sesuai Zod) → ditahan; perlu perbaikan EHIS, bukan koder.
 *   • galat bisnis lain → gagal, kembali ke koder; tidak diulang (EKL-R10).
 */

import type { EklaimError } from "@/lib/eklaim/server/errors";

export const MAKS_PERCOBAAN = 10;
const MENIT = 60_000;
const JEDA_SIRKUIT_MS = MENIT;

export type StatusAntrean = "menunggu" | "diproses" | "berhasil" | "ditahan" | "gagal" | "dibatalkan";
export const STATUS_ANTREAN: readonly StatusAntrean[] = ["menunggu", "diproses", "berhasil", "ditahan", "gagal", "dibatalkan"];
export const STATUS_AKTIF: readonly StatusAntrean[] = ["menunggu", "diproses"];

/** Jeda sebelum percobaan ke-(n+1), sesudah n percobaan gagal. */
export function jedaUlangMs(percobaan: number): number {
  return Math.min(60 * MENIT, MENIT * 2 ** Math.max(0, percobaan - 1));
}

export interface Keputusan {
  status: "menunggu" | "ditahan" | "gagal";
  /** Jumlah percobaan sesudah keputusan ini (sirkuit terbuka tidak dihitung). */
  percobaan: number;
  perluCek: boolean;
  /** ms dari sekarang — hanya untuk status menunggu. */
  jedaMs: number | null;
  /** Hentikan sisa tick: konektor/pusat data tidak terjangkau, entri lain pasti bernasib sama. */
  hentikanTick: boolean;
  keterangan: string;
}

function ulangAtauTahan(percobaan: number, keterangan: string, hentikanTick: boolean): Keputusan {
  if (percobaan >= MAKS_PERCOBAAN) {
    return {
      status: "ditahan",
      percobaan,
      perluCek: true,
      jedaMs: null,
      hentikanTick,
      keterangan: `${keterangan} Batas ${MAKS_PERCOBAAN} percobaan tercapai — kirim ulang dari antrean sesudah masalahnya selesai.`,
    };
  }
  return { status: "menunggu", percobaan, perluCek: true, jedaMs: jedaUlangMs(percobaan), hentikanTick, keterangan };
}

/**
 * `percobaanSebelum` = percobaan yang sudah tercatat SEBELUM percobaan ini. Percobaan ini dihitung kecuali
 * ditolak sirkuit (panggilan tidak pernah keluar).
 */
export function keputusanGalat(e: EklaimError, percobaanSebelum: number): Keputusan {
  const n = percobaanSebelum + 1;
  if (e.jenis === "transport") {
    if (e.kode === "CIRCUIT_OPEN") {
      return {
        status: "menunggu",
        percobaan: percobaanSebelum,
        perluCek: false,
        jedaMs: JEDA_SIRKUIT_MS,
        hentikanTick: true,
        keterangan: "Konektor E-Klaim sedang ditahan karena gagal beruntun — dicoba lagi otomatis.",
      };
    }
    return ulangAtauTahan(n, "Server E-Klaim tidak terjangkau.", true);
  }
  if (e.jenis === "bisnis" && e.kode === "E2029") {
    return ulangAtauTahan(n, "E-Klaim belum tersambung ke pusat data Kemenkes/BPJS.", true);
  }
  if (e.jenis === "konfigurasi") {
    if (e.kode === "MODE") {
      return { status: "gagal", percobaan: n, perluCek: false, jedaMs: null, hentikanTick: false, keterangan: e.pesan };
    }
    return {
      status: "ditahan",
      percobaan: n,
      perluCek: false,
      jedaMs: null,
      hentikanTick: true,
      keterangan: `Konfigurasi E-Klaim bermasalah (${e.kode}) — perbaiki di Konfigurasi E-Klaim, lalu kirim ulang dari antrean.`,
    };
  }
  if (e.jenis === "kontrak") {
    return {
      status: "ditahan",
      percobaan: n,
      perluCek: true,
      jedaMs: null,
      hentikanTick: false,
      keterangan: "Jawaban E-Klaim tidak sesuai kontrak EHIS — laporkan ke tim EHIS; status kirim dicek ulang saat dikirim lagi.",
    };
  }
  return { status: "gagal", percobaan: n, perluCek: false, jedaMs: null, hentikanTick: false, keterangan: e.pesan };
}

/** Jawaban sukses `send_claim_individual`: lengkap → berhasil; sebagian → diulang (dicek dulu) sampai batas. */
export function keputusanTerkirim(tujuan: { kemkes: boolean; bpjs: boolean }, percobaanSebelum: number): Keputusan | null {
  if (tujuan.kemkes && tujuan.bpjs) return null;
  const belum = [!tujuan.kemkes && "Kemenkes", !tujuan.bpjs && "BPJS"].filter(Boolean).join(" dan ");
  return ulangAtauTahan(percobaanSebelum + 1, `E-Klaim menerima klaim, tetapi pusat data ${belum} belum menerimanya.`, false);
}

/**
 * Interval runner antrean (ms) dari env `EKLAIM_ANTREAN_INTERVAL_MS`. Bawaan 60 detik — tanpa runner, klaim
 * yang gagal kirim diam di antrean (EG-33). `0` mematikan runner (antrean hanya lewat "Proses sekarang").
 */
export function intervalAntreanMs(env: Record<string, string | undefined> = process.env): number {
  const raw = env.EKLAIM_ANTREAN_INTERVAL_MS;
  if (raw === undefined || raw.trim() === "") return 60_000;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.max(15_000, n);
}

/** Status antrean → `klaim.kirim_status` (yang dibaca daftar & ruang kerja). */
export function kirimStatusDari(status: StatusAntrean): "antre" | "ditahan" | "terkirim" | "gagal" | "belum" {
  switch (status) {
    case "menunggu":
    case "diproses":
      return "antre";
    case "ditahan":
      return "ditahan";
    case "berhasil":
      return "terkirim";
    case "gagal":
      return "gagal";
    default:
      return "belum";
  }
}
