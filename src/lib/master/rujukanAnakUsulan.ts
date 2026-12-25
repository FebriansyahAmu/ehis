import type { LabRujukanRow, SatuanUsia } from "./labTestCatalog";

type Sumber = "OHSU" | "PH" | "RS";
type BarisUsulan = Omit<LabRujukanRow, "id">;

export interface UsulanRujukan {
  tes: string;
  parameter: string;
  satuan: string;
  sumber: Sumber;
  baris: BarisUsulan[];
}

type Isi = [low: number, high: number, tambahan?: Partial<BarisUsulan>];

const umur = (usiaMin: number, usiaMax: number, satuanUsia: SatuanUsia, [low, high, tambahan]: Isi): BarisUsulan => ({
  gender: "LP", usiaMin, usiaMax, satuanUsia, low, high, ...tambahan,
});

const enamKelompok = (...[bulanPertama, bayi, batita, balita, sekolah, remaja]: [Isi, Isi, Isi, Isi, Isi, Isi]) => [
  umur(0, 30, "hari", bulanPertama),
  umur(1, 5, "bulan", bayi),
  umur(6, 23, "bulan", batita),
  umur(2, 5, "tahun", balita),
  umur(6, 11, "tahun", sekolah),
  umur(12, 17, "tahun", remaja),
];

const DARAH = "Darah Rutin (Hematologi Lengkap)";
const ELEKTROLIT = "Elektrolit (Na / K / Cl)";
const REMAJA_PUTRI = { gender: "P" } as const;

export const RUJUKAN_ANAK_USULAN: UsulanRujukan[] = [
  {
    tes: DARAH, parameter: "Hemoglobin", satuan: "g/dL", sumber: "OHSU",
    baris: [
      ...enamKelompok([10, 18, { criticalHigh: 22.5 }], [9.5, 14], [10.5, 13.5], [11.5, 13.5], [11.5, 15.5], [13, 16, { gender: "L" }]),
      umur(12, 17, "tahun", [12, 16, REMAJA_PUTRI]),
    ],
  },
  {
    tes: DARAH, parameter: "Hematokrit", satuan: "%", sumber: "OHSU",
    baris: [
      ...enamKelompok([31, 55], [28, 42], [33, 39], [34, 40], [35, 45], [37, 49, { gender: "L" }]),
      umur(12, 17, "tahun", [36, 46, REMAJA_PUTRI]),
    ],
  },
  {
    tes: DARAH, parameter: "Eritrosit", satuan: "10⁶/µL", sumber: "OHSU",
    baris: [
      ...enamKelompok([3.1, 5.3], [2.7, 5.4], [3.7, 5.3], [3.9, 5.3], [4, 5.2], [4.5, 5.3, { gender: "L" }]),
      umur(12, 17, "tahun", [4.1, 5.1, REMAJA_PUTRI]),
    ],
  },
  {
    tes: DARAH, parameter: "Leukosit", satuan: "10³/µL", sumber: "OHSU",
    baris: enamKelompok([5.5, 19.9, { criticalHigh: 40 }], [7.4, 16.3], [6.3, 14.8], [5, 13.2], [4.8, 11.8], [4.9, 15.5]),
  },
  {
    tes: DARAH, parameter: "Trombosit", satuan: "10³/µL", sumber: "OHSU",
    baris: [
      umur(0, 30, "hari", [250, 450]),
      umur(0, 23, "bulan", [250, 600]),
      umur(2, 11, "tahun", [200, 450]),
      umur(12, 17, "tahun", [150, 400]),
    ],
  },
  {
    tes: DARAH, parameter: "MCV", satuan: "fL", sumber: "OHSU",
    baris: [
      umur(0, 3, "hari", [95, 121]),
      umur(4, 30, "hari", [85, 126]),
      umur(1, 1, "bulan", [77, 115]),
      umur(2, 5, "bulan", [74, 108]),
      umur(6, 23, "bulan", [70, 86]),
      umur(2, 5, "tahun", [75, 87]),
      umur(6, 11, "tahun", [77, 95]),
      umur(12, 17, "tahun", [78, 100]),
    ],
  },
  {
    tes: DARAH, parameter: "MCH", satuan: "pg", sumber: "OHSU",
    baris: [
      umur(0, 13, "hari", [29, 39]),
      umur(0, 5, "bulan", [26, 35]),
      umur(6, 167, "bulan", [25, 30]),
      umur(14, 17, "tahun", [27, 34]),
    ],
  },
  {
    tes: DARAH, parameter: "MCHC", satuan: "g/dL", sumber: "OHSU",
    baris: [
      umur(0, 13, "hari", [28, 36]),
      umur(0, 5, "bulan", [29, 36]),
      umur(6, 71, "bulan", [30, 36]),
      umur(6, 17, "tahun", [32, 36]),
    ],
  },
  {
    tes: DARAH, parameter: "Limfosit", satuan: "%", sumber: "OHSU",
    baris: enamKelompok([10, 59], [30, 70], [30, 70], [20, 70], [13, 45], [20, 41]),
  },
  {
    tes: DARAH, parameter: "Monosit", satuan: "%", sumber: "OHSU",
    baris: enamKelompok([1, 23], [2, 20], [3, 16], [4, 14], [3, 13], [3, 13]),
  },
  { tes: DARAH, parameter: "Eosinofil", satuan: "%", sumber: "OHSU", baris: [umur(0, 17, "tahun", [0, 6])] },
  { tes: DARAH, parameter: "Basofil", satuan: "%", sumber: "OHSU", baris: [umur(0, 17, "tahun", [0, 2])] },
  {
    tes: ELEKTROLIT, parameter: "Kalium (K)", satuan: "mEq/L", sumber: "PH",
    baris: [
      umur(0, 27, "hari", [3.4, 6, { criticalLow: 3, criticalHigh: 7 }]),
      umur(0, 11, "bulan", [3.5, 5.7, { criticalLow: 3, criticalHigh: 7 }]),
      umur(1, 16, "tahun", [3.5, 5, { criticalLow: 3, criticalHigh: 6 }]),
    ],
  },
  { tes: ELEKTROLIT, parameter: "Natrium (Na)", satuan: "mEq/L", sumber: "RS", baris: [umur(0, 17, "tahun", [135, 145])] },
  {
    tes: "Ureum", parameter: "Ureum", satuan: "mg/dL", sumber: "PH",
    baris: [umur(0, 27, "hari", [4.8, 33]), umur(0, 11, "bulan", [6, 33]), umur(1, 16, "tahun", [15, 39])],
  },
  {
    tes: "Albumin", parameter: "Albumin", satuan: "g/dL", sumber: "PH",
    baris: [umur(0, 11, "bulan", [3, 4.5]), umur(1, 16, "tahun", [3, 5])],
  },
  {
    tes: "Alkali Fosfatase (ALP)", parameter: "Alkali Fosfatase", satuan: "U/L", sumber: "PH",
    baris: [umur(0, 27, "hari", [70, 380]), umur(0, 11, "bulan", [60, 425]), umur(1, 16, "tahun", [60, 425])],
  },
  {
    tes: "Bilirubin Total / Direk", parameter: "Bilirubin Total", satuan: "mg/dL", sumber: "PH",
    baris: [
      umur(14, 31, "hari", [0, 1.2, { criticalHigh: 5 }]),
      umur(1, 11, "bulan", [0, 1.2, { criticalHigh: 5 }]),
      umur(1, 16, "tahun", [0, 1.2, { criticalHigh: 5 }]),
    ],
  },
];
