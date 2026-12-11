// EEG — istilah mengikuti ACNS Standardized Critical Care EEG Terminology (rev. 2021, Hirsch dkk.):
// latar (simetri, PDR, kontinuitas, voltase, reaktivitas) → perlambatan → gelombang epileptiform →
// pola periodik/ritmik (GPD, LPD, BIPD, GRDA, LRDA, SW) → kejang elektrografik (ESz/ESE/EClinSz).

import type { FormPenunjang, Isian, Opsi, Turunan } from "./katalogTipe";
import { daftar, kalimat, labelOpsi, paragraf, sebut, sebutMulti, sebutPilih, teks } from "./bantu";

const JENIS: Opsi[] = [
  { v: "rutin", label: "EEG rutin" },
  { v: "deprivasi", label: "Deprivasi tidur" },
  { v: "bedside", label: "Bedside / ICU" },
  { v: "video", label: "Video-EEG" },
];

const KONDISI: Opsi[] = [
  { v: "sadar", label: "Sadar" }, { v: "mengantuk", label: "Mengantuk" }, { v: "tidur", label: "Tidur" },
  { v: "tersedasi", label: "Tersedasi" }, { v: "koma", label: "Koma" },
];

const KONTINUITAS: Opsi[] = [
  { v: "kontinu", label: "Kontinu", nada: "normal" },
  { v: "hampir_kontinu", label: "Hampir kontinu", nada: "waspada" },
  { v: "diskontinu", label: "Diskontinu", nada: "abnormal" },
  { v: "burst_supresi", label: "Burst-suppression", nada: "abnormal" },
  { v: "supresi", label: "Supresi", nada: "kritis" },
];

const VOLTASE: Opsi[] = [
  { v: "normal", label: "Normal (≥ 20 µV)", nada: "normal" },
  { v: "rendah", label: "Rendah (10–< 20 µV)", nada: "waspada" },
  { v: "supresi", label: "Tersupresi (< 10 µV)", nada: "abnormal" },
];

const REAKTIVITAS: Opsi[] = [
  { v: "reaktif", label: "Reaktif", nada: "normal" },
  { v: "tidak_reaktif", label: "Tidak reaktif", nada: "abnormal" },
  { v: "tidak_diuji", label: "Tidak diuji" },
];

const SIMETRI: Opsi[] = [
  { v: "simetris", label: "Simetris", nada: "normal" },
  { v: "asimetri_ringan", label: "Asimetri ringan", nada: "waspada" },
  { v: "asimetri_jelas", label: "Asimetri jelas", nada: "abnormal" },
];

const PERLAMBATAN: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada", nada: "normal" },
  { v: "fokal_theta", label: "Fokal theta", nada: "waspada" },
  { v: "fokal_delta", label: "Fokal delta", nada: "abnormal" },
  { v: "umum_theta", label: "Umum theta", nada: "waspada" },
  { v: "umum_delta", label: "Umum delta", nada: "abnormal" },
];

const EPILEPTIFORM: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada", nada: "normal" },
  { v: "spike", label: "Spike", nada: "abnormal" },
  { v: "sharp", label: "Sharp wave", nada: "abnormal" },
  { v: "spike_wave", label: "Spike-and-wave", nada: "abnormal" },
  { v: "polispike", label: "Polispike", nada: "abnormal" },
];

const POLA: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada", nada: "normal" },
  { v: "gpd", label: "GPD", nada: "abnormal" },
  { v: "lpd", label: "LPD", nada: "abnormal" },
  { v: "bipd", label: "BIPD", nada: "abnormal" },
  { v: "grda", label: "GRDA", nada: "waspada" },
  { v: "lrda", label: "LRDA", nada: "abnormal" },
  { v: "sw", label: "SW ritmik/periodik", nada: "abnormal" },
];

const KEJANG: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada", nada: "normal" },
  { v: "esz", label: "Kejang elektrografik (ESz)", nada: "kritis" },
  { v: "eclinsz", label: "Kejang elektroklinis", nada: "kritis" },
  { v: "ese", label: "Status epileptikus elektrografik (ESE)", nada: "kritis" },
];

const AKTIVASI: Opsi[] = [
  { v: "tidak", label: "Tidak dilakukan" },
  { v: "normal", label: "Tanpa perubahan", nada: "normal" },
  { v: "abnormal", label: "Memicu abnormalitas", nada: "abnormal" },
];

const KESAN: Opsi[] = [
  { v: "normal", label: "EEG normal", nada: "normal" },
  { v: "abnormal_epileptiform", label: "Abnormal — epileptiform", nada: "abnormal" },
  { v: "abnormal_ensefalopati", label: "Abnormal — disfungsi serebral difus", nada: "abnormal" },
  { v: "abnormal_fokal", label: "Abnormal — disfungsi fokal", nada: "abnormal" },
];

const adaPerlambatan = (d: Isian) => !!teks(d, "perlambatan") && teks(d, "perlambatan") !== "tidak_ada";
const adaEpi = (d: Isian) => daftar(d, "epileptiform").some((v) => v !== "tidak_ada");
const adaPola = (d: Isian) => daftar(d, "pola").some((v) => v !== "tidak_ada");

function hitung(d: Isian): Turunan[] {
  const out: Turunan[] = [];
  const kejang = teks(d, "kejang");
  if (kejang && kejang !== "tidak_ada") {
    out.push({ label: "Kejang", nilai: labelOpsi(KEJANG, kejang), nada: "kritis", ket: "Lapor DPJP / neurologi segera — pertimbangkan tata laksana status epileptikus." });
  }
  if (teks(d, "kontinuitas") === "supresi" || teks(d, "kontinuitas") === "burst_supresi") {
    out.push({ label: "Kontinuitas", nilai: labelOpsi(KONTINUITAS, teks(d, "kontinuitas")), nada: "abnormal", ket: "Nilai bersama obat sedasi, suhu & metabolik." });
  }
  const pola = daftar(d, "pola").filter((v) => v === "lpd" || v === "lrda");
  if (pola.length) {
    out.push({ label: "Pola berisiko kejang", nilai: pola.map((v) => labelOpsi(POLA, v)).join(", "), nada: "abnormal", ket: "LPD & LRDA berkaitan kuat dengan kejang akut — pertimbangkan pemantauan EEG kontinu." });
  }
  return out;
}

function ringkas(d: Isian): string {
  return paragraf(
    kalimat(
      sebutPilih(d, "jenis", JENIS, "rekaman "),
      sebut(d, "durasi", "durasi", "menit"),
      sebutMulti(d, "kondisi", KONDISI, "kondisi "),
    ),
    kalimat(
      sebut(d, "pdr", "irama dominan posterior", "Hz", 1),
      sebutPilih(d, "simetri", SIMETRI, "latar "),
      sebutPilih(d, "kontinuitas", KONTINUITAS),
      sebutPilih(d, "voltase", VOLTASE, "voltase "),
      sebutPilih(d, "reaktivitas", REAKTIVITAS),
    ),
    kalimat(
      adaPerlambatan(d) ? `perlambatan ${labelOpsi(PERLAMBATAN, teks(d, "perlambatan")).toLowerCase()}${teks(d, "lokasi_lambat") ? ` di ${teks(d, "lokasi_lambat")}` : ""}` : teks(d, "perlambatan") && "tanpa perlambatan",
      adaEpi(d)
        ? `gelombang epileptiform ${sebutMulti(d, "epileptiform", EPILEPTIFORM) ?? ""}${teks(d, "lokasi_epi") ? ` di ${teks(d, "lokasi_epi")}` : ""}`
        : daftar(d, "epileptiform").length > 0 && "tanpa gelombang epileptiform",
      adaPola(d) && sebutMulti(d, "pola", POLA, "pola periodik/ritmik "),
      sebutPilih(d, "kejang", KEJANG, "kejang: "),
    ),
    kalimat(sebutPilih(d, "hv", AKTIVASI, "hiperventilasi "), sebutPilih(d, "fotik", AKTIVASI, "stimulasi fotik ")),
    kalimat(sebutPilih(d, "kesan", KESAN, "kesan ")),
    teks(d, "catatan"),
  );
}

export const FORM_EEG: FormPenunjang = {
  jenis: "EEG",
  judul: "Elektroensefalografi (EEG)",
  singkat: "EEG",
  deskripsi: "Laporan latar, perlambatan, epileptiform & pola periodik/ritmik dengan istilah ACNS 2021.",
  acuan: ["ACNS Standardized Critical Care EEG Terminology (rev. 2021)", "IFCN Glossary of Terms in Clinical EEG"],
  seksi: [
    {
      id: "rekaman",
      judul: "Rekaman",
      isian: [
        { key: "jenis", label: "Jenis rekaman", tipe: "pilih", lebar: 6, opsi: JENIS },
        { key: "durasi", label: "Durasi", tipe: "angka", satuan: "menit", min: 5, max: 4320, lebar: 2, bantuan: "EEG rutin minimal 20 menit." },
        { key: "kondisi", label: "Kondisi pasien", tipe: "multi", lebar: 4, opsi: KONDISI },
      ],
    },
    {
      id: "latar",
      judul: "Aktivitas latar",
      isian: [
        { key: "pdr", label: "Irama dominan posterior", tipe: "angka", satuan: "Hz", min: 1, max: 15, desimal: 1, lebar: 2, normal: { min: 8, max: 13 }, bantuan: "Dewasa 8–13 Hz; anak lebih lambat sesuai usia." },
        { key: "simetri", label: "Simetri", tipe: "pilih", lebar: 4, opsi: SIMETRI },
        { key: "kontinuitas", label: "Kontinuitas", tipe: "pilih", lebar: 6, opsi: KONTINUITAS },
        { key: "voltase", label: "Voltase", tipe: "pilih", lebar: 3, opsi: VOLTASE },
        { key: "reaktivitas", label: "Reaktivitas", tipe: "pilih", lebar: 3, opsi: REAKTIVITAS },
        { key: "perlambatan", label: "Perlambatan", tipe: "pilih", lebar: 6, opsi: PERLAMBATAN },
        { key: "lokasi_lambat", label: "Lokasi perlambatan", tipe: "teks", lebar: 6, maks: 120, placeholder: "Mis. temporal kiri (T3/T5)", tampil: adaPerlambatan },
      ],
    },
    {
      id: "epi",
      judul: "Epileptiform, pola & kejang",
      isian: [
        { key: "epileptiform", label: "Gelombang epileptiform", tipe: "multi", eksklusif: "tidak_ada", lebar: 6, opsi: EPILEPTIFORM },
        { key: "lokasi_epi", label: "Lokasi", tipe: "teks", lebar: 6, maks: 120, placeholder: "Mis. frontotemporal kanan (F8/T4)", tampil: adaEpi },
        { key: "pola", label: "Pola periodik / ritmik (ACNS)", tipe: "multi", eksklusif: "tidak_ada", lebar: 6, opsi: POLA,
          bantuan: "G = generalisata · L = lateral · BI = bilateral independen · PD = periodic discharges · RDA = rhythmic delta activity." },
        { key: "kejang", label: "Kejang elektrografik", tipe: "pilih", lebar: 6, opsi: KEJANG },
      ],
    },
    {
      id: "aktivasi",
      judul: "Aktivasi & kesan",
      isian: [
        { key: "hv", label: "Hiperventilasi", tipe: "pilih", lebar: 3, opsi: AKTIVASI },
        { key: "fotik", label: "Stimulasi fotik", tipe: "pilih", lebar: 3, opsi: AKTIVASI },
        { key: "kesan", label: "Kesan", tipe: "pilih", lebar: 6, opsi: KESAN },
        { key: "catatan", label: "Catatan / korelasi klinis", tipe: "teks", lebar: 6, baris: 2, maks: 1000 },
      ],
    },
  ],
  hitung: (d) => hitung(d),
  ringkas: (d) => ringkas(d),
};
