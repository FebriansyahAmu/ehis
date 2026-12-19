// Katalog tab Terapi (IGD · RI · RJ) — murni, dipakai bersama FE & server (Zod + layanan).
//
// Tiga terapi non-resep yang diinstruksikan dokter lalu dijalankan & dipantau perawat:
//  - Cairan infus   — NICE CG174 (2013, diperbarui 2017; surveilans 2020 tanpa perubahan): tujuan "5R"
//                     (Resusitasi · Rumatan · Penggantian · Redistribusi · Reasesmen), instruksi memuat
//                     jenis, volume & kecepatan. Kalium TIDAK ditambahkan ke kolf di bangsal.
//                     Lokasi kanula dinilai dengan skor VIP (Visual Infusion Phlebitis, Jackson 1998).
//  - Oksigen        — BTS Guideline 2017 (O'Driscoll dkk., Thorax 72 Suppl 1): oksigen diresepkan sebagai
//                     RENTANG TARGET SpO2 (94–98% umum · 88–92% risiko gagal napas hiperkapnia), alat &
//                     aliran dicatat bersama hasil oksimetri, dihentikan bila SpO2 di udara ruang ≥ target.
//  - Transfusi darah — PMK 91/2015 Standar Pelayanan Transfusi Darah + Lifeblood "Administration" (2026):
//                     cek identitas & kantong oleh 2 petugas di samping pasien, TTV ≤ 60 menit sebelum,
//                     pengamatan ketat 15 menit pertama, tiap kantong selesai ≤ 4 jam, reaksi → hentikan.
// Obat (termasuk nebulisasi) tetap lewat Resep/MAR; ventilasi mekanik lewat tab Ventilator; diet lewat Gizi.

export const JENIS_TERAPI = ["Cairan", "Oksigen", "Transfusi"] as const;
export type JenisTerapi = (typeof JENIS_TERAPI)[number];

export const STATUS_TERAPI = ["Aktif", "Selesai", "Dihentikan"] as const;
export type StatusTerapi = (typeof STATUS_TERAPI)[number];

/** Asal instruksi: dokter menulis sendiri, atau perawat mencatat instruksi lisan/telepon (TBAK). */
export const SUMBER_INSTRUKSI = ["Langsung", "Lisan", "Telepon"] as const;
export type SumberInstruksi = (typeof SUMBER_INSTRUKSI)[number];

/** Jenis catatan pelaksanaan. Mulai/Lepas membuka & menutup pemberian; Reaksi (transfusi) ikut menutup. */
export const JENIS_CATATAN = ["Mulai", "Observasi", "Ubah", "Reaksi", "Lepas"] as const;
export type JenisCatatan = (typeof JENIS_CATATAN)[number];

/** Jenis catatan yang boleh per terapi. */
export const CATATAN_PER_JENIS: Record<JenisTerapi, readonly JenisCatatan[]> = {
  Cairan: ["Mulai", "Observasi", "Ubah", "Lepas"],
  Oksigen: ["Mulai", "Observasi", "Ubah", "Lepas"],
  Transfusi: ["Mulai", "Observasi", "Reaksi", "Lepas"],
};

// ── Cairan infus ──────────────────────────────────────────────────────────────
export const TUJUAN_CAIRAN = ["Resusitasi", "Rumatan", "Penggantian", "Redistribusi"] as const;
export type TujuanCairan = (typeof TUJUAN_CAIRAN)[number];

export const CAIRAN = [
  "NaCl_09", "Ringer_Laktat", "Ringer_Asetat", "Dekstrosa_5", "Dekstrosa_10", "D5_NaCl_045",
  "Rumatan_Elektrolit", "Gelatin", "Albumin", "Lainnya",
] as const;
export type Cairan = (typeof CAIRAN)[number];

export const CAIRAN_INFO: Record<Cairan, { label: string; kelompok: "Kristaloid" | "Dekstrosa" | "Koloid" | "Lainnya" }> = {
  NaCl_09: { label: "NaCl 0,9%", kelompok: "Kristaloid" },
  Ringer_Laktat: { label: "Ringer Laktat", kelompok: "Kristaloid" },
  Ringer_Asetat: { label: "Ringer Asetat", kelompok: "Kristaloid" },
  Dekstrosa_5: { label: "Dekstrosa 5%", kelompok: "Dekstrosa" },
  Dekstrosa_10: { label: "Dekstrosa 10%", kelompok: "Dekstrosa" },
  D5_NaCl_045: { label: "D5 ½ NS (D5 NaCl 0,45%)", kelompok: "Dekstrosa" },
  Rumatan_Elektrolit: { label: "Rumatan elektrolit + dekstrosa", kelompok: "Kristaloid" },
  Gelatin: { label: "Gelatin (koloid)", kelompok: "Koloid" },
  Albumin: { label: "Albumin", kelompok: "Koloid" },
  Lainnya: { label: "Lainnya", kelompok: "Lainnya" },
};

export const AKSES_VASKULAR = ["Perifer", "CVC", "PICC", "Intraoseus"] as const;
export type AksesVaskular = (typeof AKSES_VASKULAR)[number];

/** Cara alir: pompa (ml/jam langsung) atau gravitasi dengan faktor tetes set infus. */
export const CARA_ALIR = ["Pompa", "Makro", "Mikro"] as const;
export type CaraAlir = (typeof CARA_ALIR)[number];
export const FAKTOR_TETES: Record<CaraAlir, number | null> = { Pompa: null, Makro: 20, Mikro: 60 };

export const ALASAN_LEPAS_INFUS = ["Program_Selesai", "Flebitis", "Infiltrasi", "Sumbatan", "Dicabut_Pasien", "Ganti_Lokasi", "Lainnya"] as const;
export type AlasanLepasInfus = (typeof ALASAN_LEPAS_INFUS)[number];

/** Skor VIP (Jackson 1998) — tanda & tindakan per skor. */
export const SKOR_VIP: readonly { skor: number; tanda: string; tindakan: string }[] = [
  { skor: 0, tanda: "Lokasi tampak sehat", tindakan: "Tidak ada tanda flebitis — lanjutkan pengamatan" },
  { skor: 1, tanda: "Sedikit nyeri ATAU sedikit kemerahan dekat lokasi", tindakan: "Kemungkinan tanda awal — amati ketat" },
  { skor: 2, tanda: "Dua dari: nyeri, kemerahan, bengkak", tindakan: "Flebitis tahap awal — pindahkan kanula" },
  { skor: 3, tanda: "Nyeri, kemerahan, dan pengerasan sepanjang jalur kanula", tindakan: "Flebitis sedang — pindahkan kanula, pertimbangkan terapi" },
  { skor: 4, tanda: "Nyeri, kemerahan, pengerasan, dan vena teraba keras", tindakan: "Flebitis lanjut / awal tromboflebitis — pindahkan kanula, terapi" },
  { skor: 5, tanda: "Seperti skor 4 + demam / tromboflebitis luas", tindakan: "Tromboflebitis lanjut — mulai terapi, pindahkan kanula" },
];

/** Batas pengamatan lokasi kanula — kebijakan lokal: sekali per shift (≈ 8 jam). */
export const JAM_PENILAIAN_VIP = 8;

/** Tetes per menit dari ml/jam (gravitasi). Pompa → null. */
export function tetesPerMenit(mlPerJam: number, alir: CaraAlir): number | null {
  const f = FAKTOR_TETES[alir];
  if (!f || !(mlPerJam > 0)) return null;
  return Math.round((mlPerJam * f) / 60);
}

/** Lama (menit) satu kolf habis pada kecepatan tertentu. */
export function menitHabis(volumeMl: number, mlPerJam: number): number | null {
  if (!(volumeMl > 0) || !(mlPerJam > 0)) return null;
  return Math.round((volumeMl / mlPerJam) * 60);
}

// ── Oksigen ───────────────────────────────────────────────────────────────────
export const TARGET_SPO2 = ["94-98", "88-92", "Lainnya"] as const;
export type TargetSpo2 = (typeof TARGET_SPO2)[number];
export const TARGET_SPO2_INFO: Record<Exclude<TargetSpo2, "Lainnya">, { min: number; max: number; label: string; ket: string }> = {
  "94-98": { min: 94, max: 98, label: "94–98%", ket: "Sebagian besar pasien akut" },
  "88-92": { min: 88, max: 92, label: "88–92%", ket: "Risiko gagal napas hiperkapnia (PPOK, obesitas berat, neuromuskular)" },
};

export const ALAT_O2 = ["Nasal_Kanul", "Masker_Sederhana", "Venturi", "Masker_Reservoir", "HFNC"] as const;
export type AlatO2 = (typeof ALAT_O2)[number];

export interface InfoAlatO2 {
  label: string;
  /** Batas aliran yang diterima (L/menit). */
  min: number;
  max: number;
  /** Rentang lazim untuk petunjuk. */
  lazim: string;
  /** FiO2 diatur di alat (Venturi: pilihan tetap; HFNC: 21–100). */
  fio2: "tetap" | "atur" | null;
}

export const ALAT_O2_INFO: Record<AlatO2, InfoAlatO2> = {
  Nasal_Kanul: { label: "Nasal kanul", min: 0.5, max: 6, lazim: "1–6 L/mnt (2–6 umum · 1–2 terkendali)", fio2: null },
  Masker_Sederhana: { label: "Masker sederhana", min: 5, max: 10, lazim: "5–10 L/mnt", fio2: null },
  Venturi: { label: "Masker Venturi", min: 2, max: 15, lazim: "Aliran sesuai warna adaptor", fio2: "tetap" },
  Masker_Reservoir: { label: "Masker reservoir (NRM)", min: 10, max: 15, lazim: "15 L/mnt (pasien kritis)", fio2: null },
  HFNC: { label: "Nasal kanul aliran tinggi (HFNC)", min: 5, max: 60, lazim: "30–60 L/mnt, FiO2 21–100%", fio2: "atur" },
};

/** Adaptor Venturi: FiO2 → aliran minimal (L/mnt). */
export const VENTURI: readonly { fio2: number; flow: number }[] = [
  { fio2: 24, flow: 2 }, { fio2: 28, flow: 4 }, { fio2: 31, flow: 6 },
  { fio2: 35, flow: 8 }, { fio2: 40, flow: 10 }, { fio2: 60, flow: 15 },
];

/** Galat alat/aliran/FiO2 oksigen (null = sah). */
export function galatAlatO2(alat: AlatO2, flow: number, fio2: number | null | undefined): string | null {
  const info = ALAT_O2_INFO[alat];
  if (!(flow >= info.min && flow <= info.max)) return `Aliran ${info.label} harus ${info.min}–${info.max} L/mnt`;
  if (info.fio2 === "tetap") {
    const v = VENTURI.find((x) => x.fio2 === fio2);
    if (!v) return "Pilih FiO2 adaptor Venturi";
    if (flow < v.flow) return `Venturi ${v.fio2}% butuh aliran minimal ${v.flow} L/mnt`;
  }
  if (info.fio2 === "atur" && !(typeof fio2 === "number" && fio2 >= 21 && fio2 <= 100)) return "FiO2 HFNC harus 21–100%";
  return null;
}

// ── Transfusi darah ──────────────────────────────────────────────────────────
export const KOMPONEN_DARAH = ["PRC", "WB", "TC", "FFP", "Kriopresipitat", "PRC_Leukodeplesi", "Washed_Erythrocyte"] as const;
export type KomponenDarah = (typeof KOMPONEN_DARAH)[number];

/** Lama lazim pemberian per kantong dewasa stabil (Lifeblood 2026) — bukan batas keras. */
export const KOMPONEN_INFO: Record<KomponenDarah, { label: string; singkat: string; lazim: string }> = {
  PRC: { label: "Packed Red Cells", singkat: "PRC", lazim: "1–3 jam per kantong" },
  WB: { label: "Whole Blood", singkat: "WB", lazim: "1–3 jam per kantong" },
  TC: { label: "Trombosit (Thrombocyte Concentrate)", singkat: "TC", lazim: "15–30 menit per dosis" },
  FFP: { label: "Fresh Frozen Plasma", singkat: "FFP", lazim: "± 30 menit per kantong" },
  Kriopresipitat: { label: "Kriopresipitat", singkat: "Kriopresipitat", lazim: "30–60 menit per dosis" },
  PRC_Leukodeplesi: { label: "PRC leukodeplesi", singkat: "PRC-LD", lazim: "1–3 jam per kantong" },
  Washed_Erythrocyte: { label: "Washed Erythrocyte", singkat: "WE", lazim: "1–3 jam per kantong" },
};

export const GOL_ABO = ["A", "B", "AB", "O"] as const;
export type GolAbo = (typeof GOL_ABO)[number];
export const RHESUS = ["Positif", "Negatif"] as const;
export type Rhesus = (typeof RHESUS)[number];

/** Fase pengamatan transfusi. Pra dicatat bersama "Mulai". */
export const FASE_OBSERVASI = ["15_Menit", "Berkala", "Akhir", "Pasca"] as const;
export type FaseObservasi = (typeof FASE_OBSERVASI)[number];
export const FASE_LABEL: Record<FaseObservasi, string> = {
  "15_Menit": "15 menit pertama",
  Berkala: "Berkala",
  Akhir: "Akhir kantong",
  Pasca: "Pasca transfusi",
};

/** Tanda reaksi transfusi akut (kelompok gejala ISBT, disederhanakan untuk pengamatan bangsal). */
export const GEJALA_REAKSI = [
  "Demam_Menggigil", "Urtikaria_Gatal", "Sesak_Mengi", "Hipotensi", "Takikardia",
  "Nyeri_Dada_Pinggang", "Urin_Gelap", "Mual_Muntah", "Gelisah", "Lainnya",
] as const;
export type GejalaReaksi = (typeof GEJALA_REAKSI)[number];
export const GEJALA_LABEL: Record<GejalaReaksi, string> = {
  Demam_Menggigil: "Demam / menggigil",
  Urtikaria_Gatal: "Urtikaria / gatal",
  Sesak_Mengi: "Sesak / mengi",
  Hipotensi: "Hipotensi",
  Takikardia: "Takikardia",
  Nyeri_Dada_Pinggang: "Nyeri dada / pinggang",
  Urin_Gelap: "Urin gelap / merah",
  Mual_Muntah: "Mual / muntah",
  Gelisah: "Gelisah / rasa akan mati",
  Lainnya: "Lainnya",
};

/** Tindakan saat reaksi (PMK 91/2015: hentikan, lapor dokter, kirim kantong + sampel ke BDRS). */
export const TINDAKAN_REAKSI = ["Transfusi_Dihentikan", "Akses_NaCl", "Dokter_Diberitahu", "Kantong_Dikirim_BDRS", "Sampel_Darah_Urin"] as const;
export type TindakanReaksi = (typeof TINDAKAN_REAKSI)[number];
export const TINDAKAN_REAKSI_LABEL: Record<TindakanReaksi, string> = {
  Transfusi_Dihentikan: "Transfusi dihentikan",
  Akses_NaCl: "Akses dipertahankan dengan NaCl 0,9%",
  Dokter_Diberitahu: "Dokter diberitahu",
  Kantong_Dikirim_BDRS: "Kantong & set dikirim ke BDRS",
  Sampel_Darah_Urin: "Sampel darah & urin diambil",
};

const SEL_DARAH_DONOR: Record<GolAbo, readonly GolAbo[]> = { O: ["O", "A", "B", "AB"], A: ["A", "AB"], B: ["B", "AB"], AB: ["AB"] };
const PLASMA_DONOR: Record<GolAbo, readonly GolAbo[]> = { AB: ["AB", "A", "B", "O"], A: ["A", "O"], B: ["B", "O"], O: ["O"] };

/**
 * Galat kecocokan golongan kantong ↔ pasien (null = sah). Sel darah merah: ABO donor → resipien + Rh
 * negatif boleh ke positif. Plasma/kriopresipitat: arah kebalikan, Rh tak dinilai. Trombosit tidak
 * diperiksa di sini (ABO non-identik diizinkan kebijakan BDRS). Pemeriksaan ini pelengkap — uji silang
 * BDRS tetap penentu.
 */
export function galatGolongan(
  komponen: KomponenDarah,
  pasien: { golAbo: GolAbo; rhesus: Rhesus },
  kantong: { golAbo: GolAbo; rhesus: Rhesus },
): string | null {
  if (komponen === "TC") return null;
  const plasma = komponen === "FFP" || komponen === "Kriopresipitat";
  const boleh = (plasma ? PLASMA_DONOR : SEL_DARAH_DONOR)[kantong.golAbo].includes(pasien.golAbo);
  if (!boleh) return `Golongan kantong ${kantong.golAbo} tidak kompatibel dengan pasien ${pasien.golAbo}`;
  if (!plasma && kantong.rhesus === "Positif" && pasien.rhesus === "Negatif") return "Kantong Rh positif untuk pasien Rh negatif — konfirmasi BDRS";
  return null;
}

/** Tiap kantong selesai ≤ 4 jam sejak dimulai (atau sebelum kedaluwarsa). */
export const MENIT_MAKS_KANTONG = 240;
/** Pengamatan ketat 15 menit pertama. */
export const MENIT_OBSERVASI_AWAL = 15;
/** TTV pra-transfusi paling lama 60 menit sebelum kantong dimulai. */
export const MENIT_TTV_PRA = 60;

export const BATAS = {
  indikasi: 500,
  catatan: 1000,
  nama: 120,
  alasanMin: 5,
  alasan: 500,
  toleransiMasaDepanMenit: 5,
} as const;
