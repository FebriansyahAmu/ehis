// Grouper INA-CBG tiruan (C-M16 stage 1 / C-M17 stage 2 special CMG) untuk mode data contoh — deterministik:
// koding yang sama selalu memberi hasil yang sama.
// • Pra-cek ungroupable yang sama dengan iDRG (kelamin, umur, kode pelengkap) → hasil berawalan `X`
//   (final INA-CBG ditolak).
// • Diagnosa utama ada di tabel → hasil tabel (beberapa memuat opsi special CMG). Selain itu → CBG generik
//   dari huruf bab ICD-10 + tipe kasus (prosedur / non-prosedur, rawat inap / jalan) + keparahan.
// • Tarif rawat inap mengikuti kelas hak (tabel = kelas 3; kelas 2 ×1,2; kelas 1 ×1,4). Rawat jalan satu tarif.
// DATA CONTOH — kode CBG, special CMG, dan tarif hanya ilustrasi bentuk, bukan tabel INA-CBG resmi.

import type { JenisRawat, KelasHak, OpsiGroupingDTO } from "@/lib/schemas/eklaim/klaim";
import { praCekIdrg } from "@/lib/eklaim/praCekIdrg";

export interface HasilGrouperInacbg {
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
  /** Tarif kelas 3 (rawat inap) / tarif tunggal (rawat jalan). */
  tarif: number;
  opsi?: OpsiGroupingDTO[];
  perluPx?: boolean;
}

const STENT: OpsiGroupingDTO = { kode: "RR-04-III", deskripsi: "Special prosthesis: stent koroner", tarif: 9_800_000 };

/** Kunci = diagnosa utama, atau "utama:RI"/"utama:RJ" bila hasil beda per jenis rawat. */
const TABEL: Record<string, BarisTabel> = {
  "I21.0:RI": { kode: "I-1-40-II", deskripsi: "Prosedur kardiovaskular perkutan, sedang", tarif: 22_600_000, perluPx: true, opsi: [STENT] },
  "I25.1:RI": { kode: "I-1-40-II", deskripsi: "Prosedur kardiovaskular perkutan, sedang", tarif: 22_600_000, perluPx: true, opsi: [STENT] },
  "I25.1:RJ": { kode: "Q-5-44-0", deskripsi: "Penyakit kronis kecil lain-lain", tarif: 212_000 },
  "I50.0:RI": { kode: "I-4-12-II", deskripsi: "Gagal jantung, sedang", tarif: 5_180_000 },
  "E11.5": { kode: "E-4-10-II", deskripsi: "Diabetes melitus dengan komplikasi, sedang", tarif: 4_460_000 },
  "E11.6": { kode: "E-4-10-I", deskripsi: "Diabetes melitus, ringan", tarif: 3_650_000 },
  "E11.9:RJ": { kode: "Q-5-44-0", deskripsi: "Penyakit kronis kecil lain-lain", tarif: 212_000 },
  "J18.9": { kode: "J-4-16-I", deskripsi: "Pneumonia & infeksi saluran napas bawah, ringan", tarif: 3_940_000 },
  "J44.1": { kode: "J-4-17-I", deskripsi: "Penyakit paru obstruktif kronis, ringan", tarif: 3_840_000 },
  "K35.8": { kode: "K-1-12-I", deskripsi: "Prosedur apendiks, ringan", tarif: 4_620_000, perluPx: true },
  "H25.9:RJ": { kode: "H-2-36-0", deskripsi: "Prosedur lensa mata", tarif: 5_950_000, perluPx: true },
  "O82.0": { kode: "O-6-10-I", deskripsi: "Prosedur seksio sesarea, ringan", tarif: 5_200_000 },
  "O80.0": { kode: "O-6-13-I", deskripsi: "Persalinan vaginal, ringan", tarif: 2_650_000 },
  "I63.9": { kode: "G-4-14-II", deskripsi: "Infark serebral, sedang", tarif: 5_610_000 },
  "A15.0": { kode: "A-4-14-I", deskripsi: "Tuberkulosis, ringan", tarif: 4_570_000 },
  "N18.5:RJ": { kode: "N-3-15-0", deskripsi: "Prosedur hemodialisis", tarif: 925_000, perluPx: true },
  N40: { kode: "N-1-40-I", deskripsi: "Prosedur prostat, ringan", tarif: 4_100_000 },
  "S72.0:RI": {
    kode: "M-1-30-II",
    deskripsi: "Prosedur panggul & femur, sedang",
    tarif: 18_200_000,
    perluPx: true,
    opsi: [{ kode: "RR-03-II", deskripsi: "Special prosthesis: implan fiksasi interna", tarif: 4_200_000 }],
  },
  "D64.9": { kode: "D-4-13-II", deskripsi: "Anemia & gangguan sel darah merah, sedang", tarif: 3_650_000 },
};

const FAKTOR_KELAS: Record<KelasHak, number> = { "3": 1, "2": 1.2, "1": 1.4 };
const ROMAWI = ["I", "II", "III"] as const;

function hashKecil(s: string): number {
  let h = 11;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return h;
}

const bulat = (n: number) => Math.round(n / 1000) * 1000;

export function grouperInacbgContoh(m: {
  dx: string[];
  px: string[];
  gender: "L" | "P";
  umurTahun: number | null;
  jenisRawat: JenisRawat;
  kelasHak: KelasHak;
}): HasilGrouperInacbg {
  const utama = m.dx[0];
  const ri = m.jenisRawat === "RI";
  const faktor = ri ? FAKTOR_KELAS[m.kelasHak] : 1;

  const ungroupable = praCekIdrg(m)[0];
  if (ungroupable) {
    return { kode: "X-0-98-X", deskripsi: `Ungroupable — ${ungroupable.judul.toLowerCase()}`, mdc: null, costWeight: null, tarif: 0, valid: false, opsi: [] };
  }

  const baris = TABEL[`${utama}:${m.jenisRawat}`] ?? TABEL[utama];
  if (baris && (!baris.perluPx || m.px.length > 0)) {
    return {
      kode: baris.kode,
      deskripsi: baris.deskripsi,
      mdc: null,
      costWeight: null,
      tarif: bulat(baris.tarif * faktor),
      valid: true,
      opsi: baris.opsi ?? [],
    };
  }

  // CBG generik: <huruf bab>-<tipe kasus>-<nomor>-<keparahan>.
  const denganPx = m.px.length > 0;
  const tipe = ri ? (denganPx ? 1 : 4) : denganPx ? 3 : 5;
  const sev = Math.min(3, 1 + Math.floor((m.dx.length - 1) / 2));
  const nomor = String(10 + (hashKecil(utama) % 40));
  const dasar = ri ? (denganPx ? 5_200_000 : 3_100_000) * (1 + 0.35 * (sev - 1)) : denganPx ? 640_000 : 190_000;
  return {
    kode: `${utama.charAt(0).toUpperCase()}-${tipe}-${nomor}-${ri ? ROMAWI[sev - 1] : "0"}`,
    deskripsi: `${denganPx ? "Prosedur" : "Kasus"} ${ri ? "rawat inap" : "rawat jalan"}${ri ? `, keparahan ${["ringan", "sedang", "berat"][sev - 1]}` : ""}`,
    mdc: null,
    costWeight: null,
    tarif: bulat(dasar * faktor),
    valid: true,
    opsi: [],
  };
}
