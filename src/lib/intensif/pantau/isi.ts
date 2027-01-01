import type { SetelanVentilator } from "./ventilator";

export const IRAMA = [
  "Sinus", "Sinus_Takikardia", "Sinus_Bradikardia", "Fibrilasi_Atrium", "Flutter_Atrium", "SVT", "Junctional", "Blok_AV",
  "Ekstrasistol_Ventrikel", "Pacu_Jantung", "VT", "VF", "PEA", "Asistol", "Lainnya",
] as const;
export type Irama = (typeof IRAMA)[number];

export const LABEL_IRAMA: Record<Irama, { label: string; singkat: string }> = {
  Sinus: { label: "Sinus", singkat: "Sinus" },
  Sinus_Takikardia: { label: "Sinus takikardia", singkat: "S. taki" },
  Sinus_Bradikardia: { label: "Sinus bradikardia", singkat: "S. bradi" },
  Fibrilasi_Atrium: { label: "Fibrilasi atrium", singkat: "AF" },
  Flutter_Atrium: { label: "Flutter atrium", singkat: "Flutter" },
  SVT: { label: "Takikardia supraventrikular (SVT)", singkat: "SVT" },
  Junctional: { label: "Junctional", singkat: "Junct." },
  Blok_AV: { label: "Blok AV", singkat: "Blok AV" },
  Ekstrasistol_Ventrikel: { label: "Ekstrasistol ventrikel", singkat: "VES" },
  Pacu_Jantung: { label: "Irama pacu jantung", singkat: "Pacu" },
  VT: { label: "Takikardia ventrikel (VT)", singkat: "VT" },
  VF: { label: "Fibrilasi ventrikel (VF)", singkat: "VF" },
  PEA: { label: "Aktivitas listrik tanpa nadi (PEA)", singkat: "PEA" },
  Asistol: { label: "Asistol", singkat: "Asistol" },
  Lainnya: { label: "Irama lain, tulis di CPPT", singkat: "Lain" },
};

const TANPA_CURAH_JANTUNG: readonly Irama[] = ["VT", "VF", "PEA", "Asistol"];
export const iramaGawat = (irama: Irama): boolean => TANPA_CURAH_JANTUNG.includes(irama);

export const REAKSI_PUPIL = ["Cepat", "Lambat", "Tidak_Ada", "Tidak_Dinilai"] as const;
export type ReaksiPupil = (typeof REAKSI_PUPIL)[number];

export const LABEL_REAKSI: Record<ReaksiPupil, { label: string; tanda: string }> = {
  Cepat: { label: "Cepat", tanda: "+" },
  Lambat: { label: "Lambat", tanda: "±" },
  Tidak_Ada: { label: "Tidak bereaksi", tanda: "−" },
  Tidak_Dinilai: { label: "Tidak bisa dinilai", tanda: "TN" },
};

export interface Pupil {
  ukuran: number | null;
  reaksi: ReaksiPupil;
}

export const BAGIAN_CPOT = ["wajah", "gerakan", "otot", "ventilasi"] as const;
export type BagianCpot = (typeof BAGIAN_CPOT)[number];
export type NilaiCpot = Record<BagianCpot, number>;

export const SKALA_CPOT: Record<BagianCpot, { judul: string; arti: readonly [string, string, string] }> = {
  wajah: { judul: "Ekspresi wajah", arti: ["Rileks", "Tegang", "Meringis"] },
  gerakan: { judul: "Gerakan tubuh", arti: ["Tenang", "Melindungi", "Gelisah"] },
  otot: { judul: "Tegangan otot", arti: ["Rileks", "Kaku", "Sangat kaku"] },
  ventilasi: { judul: "Ikut ventilator, atau suara", arti: ["Nyaman, bicara biasa", "Batuk, mengerang", "Melawan, menangis"] },
};

export const RASS_TERTINGGI = 4;
export const RASS_TERENDAH = -5;

export const tulisRass = (rass: number): string => (rass < 0 ? `−${-rass}` : rass > 0 ? `+${rass}` : "0");

export const ARTI_RASS: Readonly<Record<string, string>> = {
  "4": "Menyerang, membahayakan petugas",
  "3": "Sangat gelisah, menarik selang",
  "2": "Gelisah, melawan ventilator",
  "1": "Cemas, tidak tenang",
  "0": "Sadar dan tenang",
  "-1": "Mengantuk, membuka mata lebih dari 10 detik saat dipanggil",
  "-2": "Sedasi ringan, membuka mata kurang dari 10 detik saat dipanggil",
  "-3": "Sedasi sedang, bergerak saat dipanggil tanpa kontak mata",
  "-4": "Sedasi dalam, hanya merespons sentuhan",
  "-5": "Tidak merespons suara maupun sentuhan",
};

export interface JawabanCam {
  berubah: boolean;
  perhatian: boolean | null;
  pikiran: boolean | null;
}

export const ALASAN_PANTAU = ["Pelumpuh_Otot", "Tidak_Bisa_Berkomunikasi", "Menolak"] as const;
export type AlasanPantau = (typeof ALASAN_PANTAU)[number];
export type PenilaianPantau = "rass" | "cam";

export const LABEL_ALASAN_PANTAU: Record<AlasanPantau, string> = {
  Pelumpuh_Otot: "Lumpuh karena obat",
  Tidak_Bisa_Berkomunikasi: "Bahasa atau pendengaran",
  Menolak: "Pasien menolak",
};

export const ALASAN_PER_PENILAIAN: Record<PenilaianPantau, readonly AlasanPantau[]> = {
  rass: ["Pelumpuh_Otot"],
  cam: ["Tidak_Bisa_Berkomunikasi", "Menolak"],
};

export interface IsiPantau {
  irama: Irama | null;
  cvp: number | null;
  etco2: number | null;
  fio2: number | null;
  fio2Perkiraan: boolean;
  pupilKanan: Pupil | null;
  pupilKiri: Pupil | null;
  rass: number | null;
  cpot: NilaiCpot | null;
  cam: JawabanCam | null;
  ventilator: SetelanVentilator | null;
  tidakDinilai: Partial<Record<PenilaianPantau, AlasanPantau>>;
}

export const pantauKosong = (): IsiPantau => ({
  irama: null, cvp: null, etco2: null, fio2: null, fio2Perkiraan: false, pupilKanan: null, pupilKiri: null, rass: null, cpot: null, cam: null,
  ventilator: null, tidakDinilai: {},
});
