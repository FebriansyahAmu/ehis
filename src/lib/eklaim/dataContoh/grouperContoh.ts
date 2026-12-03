// Grouper iDRG tiruan (C-M09 stage 1 / C-M10 stage 2) untuk mode data contoh — deterministik: koding yang
// sama selalu memberi hasil yang sama, dan hasilnya sama dengan grouping yang sudah ada di data contoh.
// • Pra-cek C-E2 (praCekIdrg) dipakai juga di sini → yang diperingatkan layar = yang ditolak grouper (36…).
// • Diagnosa utama ada di tabel → hasil tabel (beberapa memuat opsi top-up). Selain itu → hasil generik
//   per MDC (bab ICD-10) + tingkat keparahan dari jumlah diagnosa sekunder.
// DATA CONTOH — kode DRG, cost weight, dan tarif hanya ilustrasi bentuk, bukan tabel iDRG resmi.

import type { JenisRawat, OpsiGroupingDTO } from "@/lib/schemas/eklaim/klaim";
import { praCekIdrg } from "@/lib/eklaim/praCekIdrg";

export interface HasilGrouperContoh {
  kode: string;
  deskripsi: string;
  mdc: string | null;
  costWeight: number | null;
  tarif: number;
  valid: boolean;
  opsi: OpsiGroupingDTO[];
}

interface BarisTabel {
  kode: string;
  deskripsi: string;
  mdc: string;
  cw: number;
  tarif: number;
  opsi?: OpsiGroupingDTO[];
  /** Hasil ini hanya berlaku bila ada prosedur; tanpa prosedur → hasil generik. */
  perluPx?: boolean;
}

/** Kunci = diagnosa utama, atau "utama:RI"/"utama:RJ" bila hasil beda per jenis rawat. */
const TABEL: Record<string, BarisTabel> = {
  "I21.0:RI": { kode: "0520141", deskripsi: "Prosedur kardiovaskular perkutan dengan infark miokard akut, keparahan sedang", mdc: "05", cw: 5.24, tarif: 47_650_000, perluPx: true },
  "E11.52": {
    kode: "1004121",
    deskripsi: "Gangguan endokrin & metabolik dengan prosedur kulit, keparahan sedang",
    mdc: "10",
    cw: 1.42,
    tarif: 7_450_000,
    opsi: [
      { kode: "TU-DM01", deskripsi: "Top-up perawatan luka kronis", tarif: 650_000 },
      { kode: "TU-DM02", deskripsi: "Top-up terapi insulin intensif", tarif: 420_000 },
    ],
  },
  N40: { kode: "1103111", deskripsi: "Gangguan prostat dengan prosedur, keparahan ringan", mdc: "11", cw: 0.92, tarif: 5_210_000 },
  "K35.80": { kode: "0601131", deskripsi: "Prosedur apendiks, keparahan ringan", mdc: "06", cw: 1.05, tarif: 7_120_000 },
  "J18.90": { kode: "0410141", deskripsi: "Pneumonia & infeksi saluran napas bawah, keparahan ringan", mdc: "04", cw: 0.88, tarif: 5_050_000 },
  "H25.9": { kode: "0201091", deskripsi: "Prosedur lensa mata, rawat jalan", mdc: "02", cw: 0.97, tarif: 6_480_000, perluPx: true },
  "O82.0": { kode: "1405111", deskripsi: "Seksio sesarea, keparahan ringan", mdc: "14", cw: 1.12, tarif: 6_910_000 },
  "O80.0": { kode: "1405021", deskripsi: "Persalinan pervaginam, keparahan ringan", mdc: "14", cw: 0.52, tarif: 3_410_000 },
  "I63.9": { kode: "0104141", deskripsi: "Stroke iskemik, keparahan sedang", mdc: "01", cw: 1.36, tarif: 8_240_000 },
  "A15.0": { kode: "0410161", deskripsi: "Tuberkulosis paru dengan prosedur, keparahan ringan", mdc: "04", cw: 1.18, tarif: 6_020_000 },
  "I25.1:RI": { kode: "0520131", deskripsi: "Prosedur kardiovaskular perkutan dengan stent, keparahan sedang", mdc: "05", cw: 4.86, tarif: 44_300_000, perluPx: true },
  "I25.1:RJ": { kode: "0505011", deskripsi: "Penyakit jantung, rawat jalan", mdc: "05", cw: 0.09, tarif: 318_000 },
  "I50.0:RI": {
    kode: "0510121",
    deskripsi: "Gagal jantung, keparahan sedang",
    mdc: "05",
    cw: 1.21,
    tarif: 7_980_000,
    opsi: [{ kode: "TU-JT01", deskripsi: "Top-up ekokardiografi lanjutan", tarif: 380_000 }],
  },
  "N18.5:RJ": { kode: "1103091", deskripsi: "Hemodialisis, rawat jalan", mdc: "11", cw: 0.21, tarif: 975_000, perluPx: true },
  "E11.9:RJ": { kode: "1005011", deskripsi: "Diabetes, rawat jalan", mdc: "10", cw: 0.06, tarif: 238_000 },
  "D64.9": { kode: "1601121", deskripsi: "Gangguan sel darah merah, keparahan sedang", mdc: "16", cw: 0.74, tarif: 4_610_000 },
  "J44.1": { kode: "0410171", deskripsi: "PPOK, keparahan ringan", mdc: "04", cw: 0.81, tarif: 4_920_000 },
  "E11.65": { kode: "1004011", deskripsi: "Diabetes, keparahan ringan", mdc: "10", cw: 0.69, tarif: 5_380_000 },
  "S72.00:RI": {
    kode: "0808141",
    deskripsi: "Prosedur panggul & femur, keparahan sedang",
    mdc: "08",
    cw: 3.1,
    tarif: 26_400_000,
    perluPx: true,
    opsi: [{ kode: "TU-OT01", deskripsi: "Top-up implan fiksasi interna", tarif: 4_500_000 }],
  },
};

/** MDC per bab ICD-10 (ringkas). */
const MDC_BAB: [dari: string, sampai: string, mdc: string][] = [
  ["A15", "A19", "04"],
  ["A00", "B99", "18"],
  ["C00", "D49", "17"],
  ["D50", "D89", "16"],
  ["E00", "E89", "10"],
  ["F00", "F99", "19"],
  ["G00", "G99", "01"],
  ["H00", "H59", "02"],
  ["H60", "H95", "03"],
  ["I00", "I99", "05"],
  ["J00", "J99", "04"],
  ["K00", "K95", "06"],
  ["L00", "L99", "09"],
  ["M00", "M99", "08"],
  ["N00", "N99", "11"],
  ["O00", "O9A", "14"],
  ["P00", "P96", "15"],
  ["S00", "T88", "21"],
];

const MDC_NAMA: Record<string, string> = {
  "01": "Sistem saraf",
  "02": "Mata",
  "03": "Telinga, hidung, mulut & tenggorokan",
  "04": "Sistem pernapasan",
  "05": "Sistem sirkulasi",
  "06": "Sistem pencernaan",
  "08": "Muskuloskeletal & jaringan ikat",
  "09": "Kulit, jaringan subkutan & payudara",
  "10": "Endokrin, nutrisi & metabolik",
  "11": "Ginjal & saluran kemih",
  "14": "Kehamilan, persalinan & nifas",
  "15": "Neonatus",
  "16": "Darah & sistem imun",
  "17": "Neoplasma",
  "18": "Penyakit infeksi",
  "19": "Gangguan mental",
  "21": "Cedera & keracunan",
  "23": "Faktor yang memengaruhi status kesehatan",
};

function mdcDari(kode: string): string {
  const k = kode.slice(0, 3).toUpperCase();
  return MDC_BAB.find(([a, b]) => k >= a && k <= b)?.[2] ?? "23";
}

function hashKecil(s: string): number {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return h;
}

const KEPARAHAN = ["ringan", "sedang", "berat"] as const;

export function grouperIdrgContoh(m: {
  dx: string[];
  px: string[];
  gender: "L" | "P";
  umurTahun: number | null;
  jenisRawat: JenisRawat;
}): HasilGrouperContoh {
  const utama = m.dx[0];
  const ungroupable = praCekIdrg(m)[0];
  if (ungroupable) {
    return { kode: ungroupable.kode, deskripsi: `Ungroupable — ${ungroupable.judul.toLowerCase()}`, mdc: "36", costWeight: null, tarif: 0, valid: false, opsi: [] };
  }

  const baris = TABEL[`${utama}:${m.jenisRawat}`] ?? TABEL[utama];
  if (baris && (!baris.perluPx || m.px.length > 0)) {
    return { kode: baris.kode, deskripsi: baris.deskripsi, mdc: baris.mdc, costWeight: baris.cw, tarif: baris.tarif, valid: true, opsi: baris.opsi ?? [] };
  }

  const ri = m.jenisRawat === "RI";
  const mdc = mdcDari(utama);
  const denganPx = m.px.length > 0;
  const sev = Math.min(3, 1 + Math.floor((m.dx.length - 1) / 2));
  const urut = String(10 + (hashKecil(utama) % 90));
  const cw = Math.round((ri ? (denganPx ? 1.6 : 0.9) : denganPx ? 0.35 : 0.08) * (1 + 0.3 * (sev - 1)) * 100) / 100;
  return {
    kode: `${mdc}${ri ? "1" : "5"}${denganPx ? "1" : "0"}${urut}${sev}`,
    deskripsi: `${MDC_NAMA[mdc] ?? "Lain-lain"}${denganPx ? " dengan prosedur" : ""}, ${ri ? "rawat inap" : "rawat jalan"}, keparahan ${KEPARAHAN[sev - 1]}`,
    mdc,
    costWeight: cw,
    tarif: Math.round((cw * (ri ? 5_600_000 : 3_000_000)) / 1000) * 1000,
    valid: true,
    opsi: [],
  };
}
