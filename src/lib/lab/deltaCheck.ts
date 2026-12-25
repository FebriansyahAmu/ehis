interface AmbangDelta {
  satuan: string;
  mutlak?: number;
  persen?: number;
}

export interface Delta {
  selisih: number;
  persen: number;
  naik: boolean;
  terpicu: boolean;
  batas: string | null;
}

const AMBANG: Record<string, AmbangDelta> = {
  Hemoglobin: { mutlak: 2, satuan: "g/dL" },
  Hematokrit: { mutlak: 6, satuan: "%" },
  Leukosit: { persen: 50, satuan: "10³/µL" },
  Trombosit: { persen: 30, satuan: "10³/µL" },
  "Natrium (Na)": { mutlak: 10, satuan: "mEq/L" },
  "Kalium (K)": { mutlak: 1, satuan: "mEq/L" },
  "Klorida (Cl)": { mutlak: 10, satuan: "mEq/L" },
  Kreatinin: { persen: 50, satuan: "mg/dL" },
  Ureum: { persen: 50, satuan: "mg/dL" },
  Prokalsitonin: { persen: 100, satuan: "ng/mL" },
  "Troponin I": { persen: 20, satuan: "ng/mL" },
  BNP: { persen: 30, satuan: "pg/mL" },
  "Bilirubin Total": { persen: 30, satuan: "mg/dL" },
  "AST (SGOT)": { persen: 30, satuan: "U/L" },
  "ALT (SGPT)": { persen: 30, satuan: "U/L" },
};

const bulat = (nilai: number) => Math.round(nilai * 100) / 100;

function ambangUntuk(nama: string, satuan: string): AmbangDelta | null {
  const ambang = AMBANG[nama];
  return ambang?.satuan === satuan ? ambang : null;
}

export function batasDelta(nama: string, satuan: string): string | null {
  const ambang = ambangUntuk(nama, satuan);
  if (!ambang) return null;
  return ambang.mutlak === undefined ? `berubah ${ambang.persen}% atau lebih` : `berubah ${ambang.mutlak} ${satuan} atau lebih`;
}

export function hitungDelta(kini: number, lalu: number, nama: string, satuan: string): Delta {
  const ambang = ambangUntuk(nama, satuan);
  const selisih = bulat(Math.abs(kini - lalu));
  const persen = lalu === 0 ? 0 : bulat((selisih / Math.abs(lalu)) * 100);
  return {
    selisih,
    persen,
    naik: kini >= lalu,
    terpicu:
      (ambang?.mutlak !== undefined && selisih >= ambang.mutlak) ||
      (ambang?.persen !== undefined && persen >= ambang.persen),
    batas: batasDelta(nama, satuan),
  };
}
