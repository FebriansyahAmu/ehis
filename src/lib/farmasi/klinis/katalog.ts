export const JENIS_CATATAN = ["Pemantauan", "EfekSamping", "Masalah"] as const;
export type JenisCatatan = (typeof JENIS_CATATAN)[number];

export const JENIS_LANJUTAN = ["Hasil", "Selesai", "Perkembangan", "Pelaporan", "Tanggapan"] as const;
export type JenisLanjutan = (typeof JENIS_LANJUTAN)[number];

export const LANJUTAN_UNTUK: Record<JenisCatatan, readonly JenisLanjutan[]> = {
  Pemantauan: ["Hasil", "Selesai"],
  EfekSamping: ["Perkembangan", "Pelaporan"],
  Masalah: ["Tanggapan"],
};

export const PENILAIAN_TERAPI = ["Tercapai", "Tercapai sebagian", "Belum tercapai"] as const;
export type PenilaianTerapi = (typeof PENILAIAN_TERAPI)[number];

export const KRITERIA_SERIUS = [
  "Pasien meninggal",
  "Mengancam jiwa",
  "Perlu rawat inap",
  "Rawat inap diperpanjang",
  "Cacat permanen",
  "Kelainan kongenital",
  "Kejadian medis penting lainnya",
] as const;
export type KriteriaSerius = (typeof KRITERIA_SERIUS)[number];

export const TINDAKAN_OBAT = ["Dihentikan", "Dosis dikurangi", "Diganti", "Diteruskan", "Tidak diketahui"] as const;
export type TindakanObat = (typeof TINDAKAN_OBAT)[number];

export const KESUDAHAN = ["Sembuh", "Sembuh dengan gejala sisa", "Belum sembuh", "Meninggal", "Tidak diketahui"] as const;
export type Kesudahan = (typeof KESUDAHAN)[number];

export const KAUSALITAS = [
  { nilai: "Pasti", label: "Sangat pasti (certain)" },
  { nilai: "Dapat terjadi", label: "Dapat terjadi (probable)" },
  { nilai: "Belum pasti", label: "Belum pasti (possible)" },
  { nilai: "Kemungkinan besar tidak", label: "Kemungkinan besar tidak (unlikely)" },
  { nilai: "Bersyarat", label: "Bersyarat (conditional)" },
  { nilai: "Tidak dapat dinilai", label: "Tidak dapat dinilai (unassessable)" },
] as const;
export type Kausalitas = (typeof KAUSALITAS)[number]["nilai"];
export const NILAI_KAUSALITAS = KAUSALITAS.map((k) => k.nilai);

export const DERAJAT_ALERGI = ["Ringan", "Sedang", "Berat"] as const;
export type DerajatAlergi = (typeof DERAJAT_ALERGI)[number];

export const JALUR_LAPOR = ["e-MESO", "Formulir MESO", "Pemilik izin edar"] as const;
export type JalurLapor = (typeof JALUR_LAPOR)[number];

export const KATEGORI_MASALAH = [
  "Indikasi tidak diterapi",
  "Obat tanpa indikasi",
  "Pemilihan obat tidak tepat",
  "Dosis terlalu tinggi",
  "Dosis terlalu rendah",
  "Reaksi obat tidak dikehendaki",
  "Interaksi obat",
  "Pasien tidak menggunakan obat",
  "Lainnya",
] as const;
export type KategoriMasalah = (typeof KATEGORI_MASALAH)[number];

export const JAWABAN_DOKTER = ["Diterima", "Diterima sebagian", "Ditolak"] as const;
export type JawabanDokter = (typeof JAWABAN_DOKTER)[number];

export const HASIL_MASALAH = ["Teratasi", "Teratasi sebagian", "Tidak teratasi", "Belum diketahui"] as const;
export type HasilMasalah = (typeof HASIL_MASALAH)[number];
