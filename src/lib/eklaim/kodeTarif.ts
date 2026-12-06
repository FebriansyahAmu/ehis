// Kode tarif RS INA-CBG (`kode_tarif` di set_claim_data) — dipakai server (validasi C-A22) dan UI Konfigurasi
// E-Klaim (EG-19). Kode umum = kelas RS (A–D) × kepemilikan (P pemerintah · S swasta); kode khusus = RS rujukan
// nasional bertarif sendiri.
//
// Sumber: petunjuk teknis WS E-Klaim. Hanya `DP` yang sudah teruji di instance dev (grouper menampilkan "TARIF RS
// KELAS D PEMERINTAH", 2026-12-05); kode lain [verifikasi] terhadap daftar pilihan Setup aplikasi E-Klaim RS.
// Kode yang salah TIDAK ditolak E-Klaim selama kodenya dikenal — semua tarif INA-CBG ikut salah tanpa galat,
// karena itu pilihan harus sesuai SK penetapan kelas RS.

export type KelasTarif = "A" | "B" | "C" | "D";
export type MilikTarif = "pemerintah" | "swasta";

export interface KodeTarifInfo {
  kode: KodeTarif;
  /** Label seperti di layar E-Klaim ("TARIF RS KELAS D PEMERINTAH"), ditulis kalimat biasa. */
  label: string;
  /** null = kode khusus RS rujukan nasional. */
  kelas: KelasTarif | null;
  milik: MilikTarif | null;
}

export const KODE_TARIF_LIST = ["AP", "AS", "BP", "BS", "CP", "CS", "DP", "DS", "RSCM", "RSJP", "RSD", "RSAB"] as const;
export type KodeTarif = (typeof KODE_TARIF_LIST)[number];

export const KELAS_TARIF: readonly KelasTarif[] = ["A", "B", "C", "D"];

const umum = (kelas: KelasTarif, milik: MilikTarif): KodeTarifInfo => ({
  kode: `${kelas}${milik === "pemerintah" ? "P" : "S"}` as KodeTarif,
  label: `Tarif RS kelas ${kelas} ${milik}`,
  kelas,
  milik,
});

export const KODE_TARIF_UMUM: readonly KodeTarifInfo[] = KELAS_TARIF.flatMap((k) => [umum(k, "pemerintah"), umum(k, "swasta")]);

export const KODE_TARIF_KHUSUS: readonly KodeTarifInfo[] = [
  { kode: "RSCM", label: "Tarif RSUPN Dr. Cipto Mangunkusumo", kelas: null, milik: null },
  { kode: "RSJP", label: "Tarif RSJPD Harapan Kita", kelas: null, milik: null },
  { kode: "RSD", label: "Tarif RS Kanker Dharmais", kelas: null, milik: null },
  { kode: "RSAB", label: "Tarif RSAB Harapan Kita", kelas: null, milik: null },
];

const SEMUA = new Map<string, KodeTarifInfo>([...KODE_TARIF_UMUM, ...KODE_TARIF_KHUSUS].map((i) => [i.kode, i]));

export const isKodeTarif = (v: string): v is KodeTarif => SEMUA.has(v);

/** Info kode tarif; null bila kosong atau tidak dikenal (mis. nilai env lama yang salah ketik). */
export function infoKodeTarif(kode: string | null | undefined): KodeTarifInfo | null {
  return kode ? (SEMUA.get(kode.trim().toUpperCase()) ?? null) : null;
}

/** Kepemilikan Profil RS → kelompok tarif. BUMN sengaja null: tentukan dari SK, jangan ditebak. */
const MILIK_PROFIL: Record<string, MilikTarif | null> = {
  "Pemerintah Pusat": "pemerintah",
  "Pemerintah Daerah": "pemerintah",
  "TNI/Polri": "pemerintah",
  "Swasta Nasional": "swasta",
  BUMN: null,
};

export interface SaranKodeTarif {
  /** null = Profil RS tidak cukup untuk menyarankan (kelas/kepemilikan tak terpetakan). */
  kode: KodeTarif | null;
  kelas: KelasTarif | null;
  milik: MilikTarif | null;
}

/** Kode tarif yang lazim untuk kelas & kepemilikan di Profil RS — hanya saran, keputusan tetap dari SK. */
export function saranKodeTarif(profil: { kelas: string; kepemilikan: string }): SaranKodeTarif {
  const kelas = (["A", "B", "C", "D"] as const).find((k) => profil.kelas === k || profil.kelas.startsWith(`${k} `)) ?? null;
  const milik = MILIK_PROFIL[profil.kepemilikan] ?? null;
  return { kode: kelas && milik ? umum(kelas, milik).kode : null, kelas, milik };
}
