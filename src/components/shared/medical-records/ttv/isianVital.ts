import type { IGDVitalSigns } from "@/lib/data";

export interface IsianVital {
  tdS: string;
  tdD: string;
  nadi: string;
  rr: string;
  suhu: string;
  spo2: string;
  gcsE: string;
  gcsV: string;
  gcsM: string;
  nyeri: string;
  bb: string;
  tb: string;
}

const WAJIB: Record<Exclude<keyof IsianVital, "bb" | "tb">, string> = {
  tdS: "Tekanan darah sistolik",
  tdD: "Tekanan darah diastolik",
  nadi: "Nadi",
  rr: "Respirasi",
  suhu: "Suhu",
  spo2: "SpO₂",
  gcsE: "GCS Eye",
  gcsV: "GCS Verbal",
  gcsM: "GCS Motor",
  nyeri: "Skala nyeri",
};

const teks = (nilai: number | undefined): string => (nilai === undefined ? "" : String(nilai));

export const isianDariVital = (vital: IGDVitalSigns | null): IsianVital => ({
  tdS: teks(vital?.tdSistolik),
  tdD: teks(vital?.tdDiastolik),
  nadi: teks(vital?.nadi),
  rr: teks(vital?.respirasi),
  suhu: teks(vital?.suhu),
  spo2: teks(vital?.spo2),
  gcsE: teks(vital?.gcsEye),
  gcsV: teks(vital?.gcsVerbal),
  gcsM: teks(vital?.gcsMotor),
  nyeri: teks(vital?.skalaNyeri),
  bb: teks(vital?.beratBadan),
  tb: teks(vital?.tinggiBadan),
});

export const belumDiisi = (isian: IsianVital): string[] =>
  (Object.keys(WAJIB) as (keyof typeof WAJIB)[]).filter((k) => isian[k].trim() === "").map((k) => WAJIB[k]);

export function vitalDariIsian(isian: IsianVital): IGDVitalSigns | null {
  if (belumDiisi(isian).length > 0) return null;
  return {
    tdSistolik: Number(isian.tdS),
    tdDiastolik: Number(isian.tdD),
    nadi: Number(isian.nadi),
    respirasi: Number(isian.rr),
    suhu: Number(isian.suhu),
    spo2: Number(isian.spo2),
    gcsEye: Number(isian.gcsE),
    gcsVerbal: Number(isian.gcsV),
    gcsMotor: Number(isian.gcsM),
    skalaNyeri: Number(isian.nyeri),
    beratBadan: isian.bb ? Number(isian.bb) : undefined,
    tinggiBadan: isian.tb ? Number(isian.tb) : undefined,
  };
}
