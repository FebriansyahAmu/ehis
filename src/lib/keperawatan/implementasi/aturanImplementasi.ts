// Aturan murni Implementasi Keperawatan — dipakai bersama form (FE) dan Service (server) agar
// validasi tidak berbeda. Tanpa dependensi (aman diimpor di browser & Node).
//
// Acuan:
//   - Proses keperawatan 5 tahap (pengkajian → diagnosis → perencanaan → IMPLEMENTASI → evaluasi);
//     standar 3S PPNI: SDKI (diagnosis) · SLKI (luaran) · SIKI (intervensi). Tindakan SIKI
//     dikelompokkan Observasi · Terapeutik · Edukasi · Kolaborasi (OTEK).
//   - UU 17/2023 Kesehatan (Ps. 454 mencabut UU 38/2014; peraturan pelaksananya tetap berlaku
//     sepanjang tak bertentangan) + PMK 26/2019: perawat wajib mendokumentasikan asuhan;
//     tindakan medis hanya lewat pelimpahan wewenang (delegatif / mandat) dari dokter, dicatat
//     siapa pemberi instruksinya.
//   - Prinsip dokumentasi ANA (2010): tepat waktu & berurutan, dapat diaudit, selaras proses
//     keperawatan → tiap tindakan yang DILAKUKAN wajib disertai RESPON pasien.
//   - Riset "missed nursing care" (MISSCARE, AHRQ PSNet): tindakan yang tidak dilakukan perlu
//     dicatat beserta ALASAN agar bisa dipantau, bukan hilang tanpa jejak.

export const KATEGORI_TINDAKAN = ["Observasi", "Terapeutik", "Edukasi", "Kolaborasi"] as const;
export type KategoriTindakan = (typeof KATEGORI_TINDAKAN)[number];

export const STATUS_PELAKSANAAN = ["Dilakukan", "Ditunda", "Tidak_Dilakukan"] as const;
export type StatusPelaksanaan = (typeof STATUS_PELAKSANAAN)[number];

export const ALASAN_TIDAK = [
  "Pasien_Menolak",
  "Kondisi_Klinis",
  "Pasien_Di_Luar_Ruangan",
  "Pasien_Istirahat",
  "Alat_Bahan_Tidak_Tersedia",
  "Instruksi_Berubah",
  "Lainnya",
] as const;
export type AlasanTidak = (typeof ALASAN_TIDAK)[number];

export const SIFAT_TINDAKAN = ["Mandiri", "Kolaborasi", "Delegasi"] as const;
export type SifatTindakan = (typeof SIFAT_TINDAKAN)[number];

export type Shift = "Pagi" | "Siang" | "Malam";

export const LABEL_STATUS: Record<StatusPelaksanaan, string> = {
  Dilakukan: "Dilakukan",
  Ditunda: "Ditunda",
  Tidak_Dilakukan: "Tidak dilakukan",
};

export const LABEL_ALASAN: Record<AlasanTidak, string> = {
  Pasien_Menolak: "Pasien/keluarga menolak",
  Kondisi_Klinis: "Kondisi klinis tidak memungkinkan",
  Pasien_Di_Luar_Ruangan: "Pasien di luar ruangan",
  Pasien_Istirahat: "Pasien sedang istirahat",
  Alat_Bahan_Tidak_Tersedia: "Alat/bahan tidak tersedia",
  Instruksi_Berubah: "Instruksi diubah/dihentikan",
  Lainnya: "Lainnya",
};

export const LABEL_SIFAT: Record<SifatTindakan, string> = {
  Mandiri: "Mandiri",
  Kolaborasi: "Kolaborasi",
  Delegasi: "Delegasi",
};

export const KETERANGAN_SIFAT: Record<SifatTindakan, string> = {
  Mandiri: "Kewenangan perawat sendiri",
  Kolaborasi: "Bersama profesi lain",
  Delegasi: "Pelimpahan wewenang dokter (PMK 26/2019)",
};

export const BATAS = {
  tindakan: 500,
  respon: 1000,
  alasanCatatan: 500,
  pemberiInstruksi: 200,
  itemPerSesi: 20,
  alasanHapusMin: 5,
  alasanHapus: 500,
  /** Toleransi jam perangkat yang sedikit maju (menit). */
  toleransiMasaDepanMenit: 5,
} as const;

/** Sifat bawaan per kategori: tindakan Kolaborasi → Kolaborasi, selainnya Mandiri. */
export function sifatBawaan(kategori: KategoriTindakan): SifatTindakan {
  return kategori === "Kolaborasi" ? "Kolaborasi" : "Mandiri";
}

/** Shift jaga dari jam lokal RS (0–23) — sama dengan evaluasi shift. */
export function shiftDariJam(jam: number): Shift {
  return jam >= 6 && jam < 14 ? "Pagi" : jam >= 14 && jam < 21 ? "Siang" : "Malam";
}

export interface ImplementasiItemDraft {
  kategori: KategoriTindakan;
  tindakan: string;
  status: StatusPelaksanaan;
  respon?: string;
  alasan?: AlasanTidak | "";
  alasanCatatan?: string;
  sifat?: SifatTindakan;
  pemberiInstruksi?: string;
}

export type GalatItem = Partial<Record<"tindakan" | "respon" | "alasan" | "alasanCatatan" | "pemberiInstruksi", string>>;

/**
 * Validasi satu tindakan. Mengembalikan galat per isian (kosong = sah).
 *   - Dilakukan → respon pasien wajib (ANA: jangan mencatat tindakan tanpa responnya).
 *   - Ditunda / Tidak dilakukan → alasan wajib; "Lainnya" wajib keterangan.
 *   - Delegasi → nama pemberi instruksi (dokter) wajib.
 */
export function validasiItem(it: ImplementasiItemDraft): GalatItem {
  const g: GalatItem = {};
  const tindakan = it.tindakan.trim();
  if (!tindakan) g.tindakan = "Tuliskan tindakan yang dilakukan";
  else if (tindakan.length > BATAS.tindakan) g.tindakan = `Maksimal ${BATAS.tindakan} karakter`;

  const respon = (it.respon ?? "").trim();
  if (it.status === "Dilakukan") {
    if (respon.length < 3) g.respon = "Catat respon pasien terhadap tindakan ini";
  }
  if (respon.length > BATAS.respon) g.respon = `Maksimal ${BATAS.respon} karakter`;

  if (it.status !== "Dilakukan") {
    if (!it.alasan) g.alasan = it.status === "Ditunda" ? "Pilih alasan penundaan" : "Pilih alasan tidak dilakukan";
    else if (it.alasan === "Lainnya" && !(it.alasanCatatan ?? "").trim()) g.alasanCatatan = "Jelaskan alasannya";
  }
  if ((it.alasanCatatan ?? "").trim().length > BATAS.alasanCatatan) g.alasanCatatan = `Maksimal ${BATAS.alasanCatatan} karakter`;

  const pemberi = (it.pemberiInstruksi ?? "").trim();
  if (it.sifat === "Delegasi" && !pemberi) g.pemberiInstruksi = "Tulis nama dokter pemberi instruksi";
  if (pemberi.length > BATAS.pemberiInstruksi) g.pemberiInstruksi = `Maksimal ${BATAS.pemberiInstruksi} karakter`;
  return g;
}

/** Waktu pelaksanaan sah: tidak di masa depan (dengan toleransi) dan tidak sebelum kunjungan dimulai. */
export function galatWaktu(waktu: Date, sekarang: Date, mulaiKunjungan?: Date | null): string | null {
  if (Number.isNaN(waktu.getTime())) return "Waktu tidak valid";
  if (waktu.getTime() > sekarang.getTime() + BATAS.toleransiMasaDepanMenit * 60_000) return "Waktu pelaksanaan tidak boleh di masa depan";
  if (mulaiKunjungan && waktu.getTime() < mulaiKunjungan.getTime() - 60_000) return "Waktu pelaksanaan sebelum kunjungan dimulai";
  return null;
}
