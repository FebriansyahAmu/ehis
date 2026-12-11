// Uji latih jantung (treadmill) — pedoman ACC/AHA Exercise Testing & AHA Scientific Statement Exercise
// Standards: protokol, respons laju & TD, gejala, perubahan ST (depresi horizontal/downsloping ≥ 1 mm
// 80 ms setelah titik J), aritmia, alasan berhenti. Duke Treadmill Score (Mark dkk. 1987, protokol Bruce)
// = waktu latihan (menit) − 5 × deviasi ST maks (mm) − 4 × indeks angina; ≥ +5 risiko rendah,
// −10 s.d. +4 sedang, < −10 tinggi. Target laju = 220 − umur; adekuat ≥ 85%.

import type { FormPenunjang, Isian, KonteksPasien, Opsi, Turunan } from "./katalogTipe";
import { SADAPAN, angka, daftar, fmt, kalimat, kalimatBerlabel, labelOpsi, paragraf, sebut, sebutMulti, sebutPilih, teks } from "./bantu";

const PROTOKOL: Opsi[] = [
  { v: "bruce", label: "Bruce" }, { v: "bruce_mod", label: "Bruce modifikasi" }, { v: "naughton", label: "Naughton" }, { v: "lain", label: "Lainnya" },
];
const ANGINA: Opsi[] = [
  { v: "0", label: "Tidak ada", nada: "normal" },
  { v: "1", label: "Tidak membatasi", nada: "abnormal" },
  { v: "2", label: "Membatasi latihan", nada: "abnormal" },
];
const MORF_ST: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada perubahan", nada: "normal" },
  { v: "upsloping", label: "Depresi upsloping", nada: "waspada" },
  { v: "horizontal", label: "Depresi horizontal", nada: "abnormal" },
  { v: "downsloping", label: "Depresi downsloping", nada: "abnormal" },
  { v: "elevasi", label: "Elevasi", nada: "kritis" },
];
const ARITMIA: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada", nada: "normal" },
  { v: "pvc_jarang", label: "PVC jarang", nada: "waspada" },
  { v: "pvc_sering", label: "PVC sering / couplet", nada: "abnormal" },
  { v: "svt", label: "SVT / fibrilasi atrium", nada: "abnormal" },
  { v: "nsvt", label: "VT nonsustained", nada: "kritis" },
  { v: "vt", label: "VT sustained", nada: "kritis" },
];
const RESPONS_TD: Opsi[] = [
  { v: "normal", label: "Normal", nada: "normal" },
  { v: "hipertensif", label: "Hipertensif", nada: "waspada" },
  { v: "datar", label: "Datar", nada: "abnormal" },
  { v: "hipotensif", label: "Hipotensif (turun)", nada: "kritis" },
];
const BERHENTI: Opsi[] = [
  { v: "target", label: "Target laju tercapai" }, { v: "lelah", label: "Kelelahan" }, { v: "sesak", label: "Sesak napas" },
  { v: "angina", label: "Angina", nada: "abnormal" }, { v: "st", label: "Perubahan ST", nada: "abnormal" },
  { v: "aritmia", label: "Aritmia", nada: "abnormal" }, { v: "hipotensi", label: "Hipotensi", nada: "abnormal" },
  { v: "klaudikasio", label: "Klaudikasio / nyeri tungkai" }, { v: "pasien", label: "Permintaan pasien" },
];
const KESIMPULAN: Opsi[] = [
  { v: "negatif", label: "Negatif iskemia", nada: "normal" },
  { v: "positif", label: "Positif iskemia", nada: "abnormal" },
  { v: "equivocal", label: "Meragukan (equivocal)", nada: "waspada" },
  { v: "nondiagnostik", label: "Tidak diagnostik (submaksimal)", nada: "waspada" },
];

/** Duke Treadmill Score — hanya sah untuk protokol Bruce. */
export function skorDuke(menit: number, stMm: number, indeksAngina: number): number {
  return menit - 5 * stMm - 4 * indeksAngina;
}

export function risikoDuke(skor: number): { label: string; nada: Turunan["nada"] } {
  if (skor >= 5) return { label: "Risiko rendah", nada: "normal" };
  if (skor >= -10) return { label: "Risiko sedang", nada: "waspada" };
  return { label: "Risiko tinggi", nada: "kritis" };
}

// Tahap Bruce (3 menit/tahap): kecepatan mph & kemiringan.
const TAHAP_BRUCE: [number, number][] = [[1.7, 0.1], [2.5, 0.12], [3.4, 0.14], [4.2, 0.16], [5.0, 0.18], [5.5, 0.2], [6.0, 0.22]];

/**
 * Estimasi METs protokol Bruce — persamaan metabolik treadmill ACSM (berjalan) pada tahap yang sedang
 * berjalan saat uji dihentikan: VO2 = 3,5 + 0,1·S + 1,8·S·G (S m/mnt, G desimal); METs = VO2 / 3,5.
 * Tanpa berpegangan; berpegangan pada rel → melebih-lebihkan kapasitas.
 */
export function metsBruce(menit: number): number {
  const tahap = Math.min(TAHAP_BRUCE.length, Math.max(1, Math.ceil(menit / 3)));
  const [mph, grade] = TAHAP_BRUCE[tahap - 1];
  const s = mph * 26.8;
  return (3.5 + 0.1 * s + 1.8 * s * grade) / 3.5;
}

const adaSt = (d: Isian) => !!teks(d, "st_morf") && teks(d, "st_morf") !== "tidak_ada";

function hitung(d: Isian, k: KonteksPasien): Turunan[] {
  const out: Turunan[] = [];
  const hrMaks = angka(d, "hr_maks");
  if (k.umur !== undefined && k.umur > 0) {
    const target = 220 - k.umur;
    if (hrMaks !== undefined) {
      const persen = (hrMaks / target) * 100;
      out.push({ label: "Laju puncak", nilai: `${fmt(persen)}% dari ${target} x/mnt`, nada: persen >= 85 ? "normal" : "waspada", ket: persen >= 85 ? "Uji adekuat (≥ 85% laju maksimal prediksi)." : "Submaksimal — sensitivitas iskemia berkurang." });
    } else {
      out.push({ label: "Target laju", nilai: `${target} x/mnt · 85% = ${fmt(target * 0.85)} x/mnt`, nada: "info" });
    }
  }
  const tdPuncak = angka(d, "sis_puncak");
  const tdIst = angka(d, "sis_istirahat");
  if (hrMaks !== undefined && tdPuncak !== undefined) {
    out.push({ label: "Double product", nilai: `${fmt(hrMaks * tdPuncak)} mmHg·x/mnt`, nada: "info" });
  }
  if (tdPuncak !== undefined && tdIst !== undefined && tdPuncak < tdIst - 10) {
    out.push({ label: "TD sistolik", nilai: `Turun ${fmt(tdIst - tdPuncak)} mmHg`, nada: "kritis", ket: "Penurunan > 10 mmHg saat latihan — penanda risiko tinggi / indikasi henti uji." });
  }
  const durasi = angka(d, "durasi");
  const protokol = teks(d, "protokol");
  if (durasi !== undefined && protokol === "bruce") {
    const m = metsBruce(durasi);
    if (m > 0 && angka(d, "mets") === undefined) {
      out.push({ label: "Estimasi METs", nilai: `${fmt(m, 1)} METs`, nada: m >= 10 ? "normal" : m >= 5 ? "waspada" : "abnormal", ket: "Persamaan ACSM pada tahap Bruce saat berhenti (tanpa berpegangan)." });
    }
  }
  const angina = teks(d, "angina");
  const st = angka(d, "st_mm") ?? (teks(d, "st_morf") === "tidak_ada" ? 0 : undefined);
  if (durasi !== undefined && angina && st !== undefined) {
    if (protokol === "bruce") {
      const skor = skorDuke(durasi, st, Number(angina));
      const r = risikoDuke(skor);
      out.push({ label: "Duke Treadmill Score", nilai: `${skor >= 0 ? "+" : ""}${fmt(skor, 1)} · ${r.label}`, nada: r.nada, ket: "≥ +5 rendah · −10 s.d. +4 sedang · < −10 tinggi." });
    } else if (protokol) {
      out.push({ label: "Duke Treadmill Score", nilai: "Tidak dihitung", nada: "info", ket: "Skor Duke hanya tervalidasi untuk protokol Bruce." });
    }
  }
  return out;
}

function ringkas(d: Isian): string {
  return paragraf(
    kalimat(
      sebutPilih(d, "protokol", PROTOKOL, "protokol "),
      sebut(d, "durasi", "durasi latihan", "menit", 1),
      sebut(d, "stage", "mencapai tahap"),
      sebut(d, "mets", "", "METs", 1)?.trim(),
      teks(d, "obat") && `obat: ${teks(d, "obat")}`,
    ),
    kalimatBerlabel(
      "Hemodinamik",
      sebut(d, "hr_istirahat", "laju istirahat", "x/mnt"),
      sebut(d, "hr_maks", "laju puncak", "x/mnt"),
      angka(d, "sis_istirahat") !== undefined && `TD istirahat ${fmt(angka(d, "sis_istirahat")!)}/${fmt(angka(d, "dia_istirahat") ?? 0)} mmHg`,
      angka(d, "sis_puncak") !== undefined && `TD puncak ${fmt(angka(d, "sis_puncak")!)}/${fmt(angka(d, "dia_puncak") ?? 0)} mmHg`,
      sebutPilih(d, "respons_td", RESPONS_TD, "respons TD "),
    ),
    kalimat(
      sebutPilih(d, "angina", ANGINA, "angina "),
      adaSt(d)
        ? `${labelOpsi(MORF_ST, teks(d, "st_morf")).toLowerCase()} ST${angka(d, "st_mm") !== undefined ? ` ${fmt(angka(d, "st_mm")!, 1)} mm` : ""}${daftar(d, "st_sadapan").length ? ` di ${daftar(d, "st_sadapan").join(", ")}` : ""}`
        : teks(d, "st_morf") && "tanpa perubahan ST bermakna",
      sebutMulti(d, "aritmia", ARITMIA, "aritmia: "),
      sebutPilih(d, "berhenti", BERHENTI, "dihentikan karena "),
    ),
    kalimat(sebutPilih(d, "kesimpulan", KESIMPULAN, "kesimpulan ")),
    teks(d, "catatan"),
  );
}

export const FORM_TREADMILL: FormPenunjang = {
  jenis: "Treadmill Test",
  judul: "Uji latih jantung (treadmill)",
  singkat: "Treadmill",
  deskripsi: "Protokol, respons hemodinamik, gejala, perubahan ST, Duke Treadmill Score & METs.",
  acuan: [
    "ACC/AHA Guideline Update for Exercise Testing",
    "AHA Scientific Statement — Exercise Standards for Testing and Training",
    "Duke Treadmill Score (Mark dkk., 1987)",
  ],
  seksi: [
    {
      id: "protokol",
      judul: "Protokol & istirahat",
      isian: [
        { key: "protokol", label: "Protokol", tipe: "pilih", lebar: 6, opsi: PROTOKOL },
        { key: "obat", label: "Obat saat uji", tipe: "teks", lebar: 6, maks: 160, placeholder: "Mis. bisoprolol 2,5 mg pagi ini (memengaruhi respons laju)" },
        { key: "hr_istirahat", label: "Laju istirahat", tipe: "angka", satuan: "x/mnt", min: 30, max: 200, normal: { min: 50, max: 100 } },
        { key: "sis_istirahat", label: "TD sistolik istirahat", tipe: "angka", satuan: "mmHg", min: 60, max: 260 },
        { key: "dia_istirahat", label: "TD diastolik istirahat", tipe: "angka", satuan: "mmHg", min: 30, max: 160 },
      ],
    },
    {
      id: "latihan",
      judul: "Latihan & puncak",
      isian: [
        { key: "durasi", label: "Durasi latihan", tipe: "angka", satuan: "menit", min: 0, max: 30, desimal: 1, bantuan: "Desimal menit: 9,5 = 9 menit 30 detik." },
        { key: "stage", label: "Tahap tercapai", tipe: "angka", min: 1, max: 10 },
        { key: "mets", label: "METs (alat)", tipe: "angka", satuan: "METs", min: 1, max: 25, desimal: 1, bantuan: "Kosongkan bila memakai estimasi Bruce otomatis." },
        { key: "hr_maks", label: "Laju puncak", tipe: "angka", satuan: "x/mnt", min: 40, max: 230 },
        { key: "sis_puncak", label: "TD sistolik puncak", tipe: "angka", satuan: "mmHg", min: 60, max: 300, normal: { max: 250 } },
        { key: "dia_puncak", label: "TD diastolik puncak", tipe: "angka", satuan: "mmHg", min: 30, max: 160, normal: { max: 115 } },
        { key: "respons_td", label: "Respons tekanan darah", tipe: "pilih", lebar: 6, opsi: RESPONS_TD },
      ],
    },
    {
      id: "iskemia",
      judul: "Gejala, ST & aritmia",
      ket: "Deviasi ST diukur 80 ms setelah titik J, di sadapan mana pun kecuali aVR.",
      isian: [
        { key: "angina", label: "Angina (indeks Duke)", tipe: "pilih", lebar: 6, opsi: ANGINA },
        { key: "st_morf", label: "Perubahan ST", tipe: "pilih", lebar: 6, opsi: MORF_ST },
        { key: "st_mm", label: "Deviasi ST maksimal", tipe: "angka", satuan: "mm", min: 0, max: 10, desimal: 1, tampil: adaSt },
        { key: "st_sadapan", label: "Sadapan", tipe: "multi", lebar: 6, opsi: SADAPAN.filter((s) => s.v !== "aVR"), tampil: adaSt },
        { key: "aritmia", label: "Aritmia", tipe: "multi", eksklusif: "tidak_ada", lebar: 6, opsi: ARITMIA },
        { key: "berhenti", label: "Alasan berhenti", tipe: "pilih", lebar: 6, opsi: BERHENTI },
      ],
    },
    {
      id: "kesimpulan",
      judul: "Kesimpulan",
      isian: [
        { key: "kesimpulan", label: "Kesimpulan", tipe: "pilih", lebar: 6, opsi: KESIMPULAN },
        { key: "catatan", label: "Catatan / fase pemulihan", tipe: "teks", lebar: 6, baris: 2, maks: 1000 },
      ],
    },
  ],
  hitung,
  ringkas: (d) => ringkas(d),
};
