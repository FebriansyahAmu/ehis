// Aturan murni "pulang SEP → surat kontrol" (dipakai bersama server & klien, tanpa I/O).
// Urutan kerja Rawat Inap: (1) kunjungan selesai (disposisi) → (2) tanggal pulang dikirim ke SEP
// (V-Claim SEP/2.0/updtglplg) → (3) surat kontrol pasca ranap (RencanaKontrol/insert).
// Tanggal pulang = hari dari tanggal keluar EFEKTIF kunjungan (selesaiAt): selesai pertama,
// atau tanggal keluar baru bila kunjungan dibuka ulang "perbaikan menyeluruh" lalu diselesaikan lagi.

export type StatusPulangKode = "1" | "3" | "4" | "5";

export const STATUS_PULANG_LABEL: Record<StatusPulangKode, string> = {
  "1": "Atas persetujuan dokter",
  "3": "Atas permintaan sendiri",
  "4": "Meninggal",
  "5": "Lain-lain",
};

/** Jenis disposisi EHIS → statusPulang V-Claim. Dirujuk = "5" (V-Claim tak punya kode rujuk). */
export function statusPulangDariDisposisi(jenis: string | null | undefined): StatusPulangKode | null {
  switch (jenis) {
    case "Pulang": return "1";
    case "APS": return "3";
    case "Meninggal": return "4";
    case "Rujuk": return "5";
    default: return null;
  }
}

/** Status kunjungan yang berarti pasien sudah keluar. */
export const STATUS_SELESAI = ["Completed", "Closed", "Billed", "Claimed"] as const;

/**
 * Tahap gerbang surat kontrol:
 *  - `belum-selesai` — kunjungan belum diselesaikan (atau dibuka ulang)
 *  - `tanpa-sep`     — pasien BPJS tetapi SEP rawat inap belum terbit
 *  - `perlu-update`  — SEP belum berisi tanggal pulang
 *  - `berubah`       — tanggal pulang di SEP ≠ tanggal keluar kunjungan sekarang
 *  - `meninggal`     — pasien meninggal: tanggal pulang tetap dikirim, surat kontrol tidak relevan
 *  - `siap`          — surat kontrol boleh diterbitkan
 */
export type TahapPulang = "belum-selesai" | "tanpa-sep" | "perlu-update" | "berubah" | "meninggal" | "siap";

export interface GerbangInput {
  selesai: boolean;
  bpjs: boolean;
  disposisiJenis: string | null;
  /** Tanggal keluar efektif (YYYY-MM-DD, zona RS). */
  tglKeluar: string | null;
  sepTerbit: boolean;
  /** Tanggal pulang tersimpan di SEP (YYYY-MM-DD) — null bila belum dikirim. */
  sepTglPulang: string | null;
}

export function tahapPulang(g: GerbangInput): TahapPulang {
  if (!g.selesai || !g.tglKeluar) return "belum-selesai";
  if (g.bpjs) {
    if (!g.sepTerbit) return "tanpa-sep";
    if (!g.sepTglPulang) return "perlu-update";
    if (g.sepTglPulang !== g.tglKeluar) return "berubah";
  }
  if (g.disposisiJenis === "Meninggal") return "meninggal";
  return "siap";
}

export const ALASAN_TAHAP: Record<Exclude<TahapPulang, "siap">, string> = {
  "belum-selesai": "Selesaikan kunjungan lebih dulu di sub-menu Pasien Pulang.",
  "tanpa-sep": "SEP rawat inap belum terbit — terbitkan lewat Ubah Penjamin di registrasi.",
  "perlu-update": "Tanggal pulang belum terkirim ke SEP — pengiriman otomatis saat kunjungan diselesaikan belum berhasil.",
  "berubah": "Tanggal keluar kunjungan berbeda dengan tanggal pulang di SEP — kirim ulang tanggal pulang.",
  "meninggal": "Pasien meninggal — surat kontrol tidak diterbitkan.",
};

/** Tambah n hari ke tanggal YYYY-MM-DD (aritmetika kalender, tanpa zona). */
export function tambahHari(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Selisih hari kalender b − a (YYYY-MM-DD). */
export function selisihHari(a: string, b: string): number {
  const ta = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const tb = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((tb - ta) / 86_400_000);
}

/**
 * Validasi tanggal rencana kontrol pasca ranap: sesudah tanggal pulang & tidak di masa lalu.
 * Mengembalikan pesan galat atau null.
 */
export function cekTanggalKontrol(tanggal: string, tglPulang: string, hariIni: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return "Tanggal kontrol belum valid.";
  if (tanggal <= tglPulang) return "Tanggal kontrol harus sesudah tanggal pulang.";
  if (tanggal < hariIni) return "Tanggal kontrol tidak boleh di masa lalu.";
  return null;
}
