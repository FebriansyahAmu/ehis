import type { IGDVitalSigns, StatusKesadaran } from "@/lib/data";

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
  kesadaran: StatusKesadaran | "";
  bb: string;
  tb: string;
}

export interface Pengukuran {
  vitalSigns: IGDVitalSigns;
  statusKesadaran: StatusKesadaran;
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
  kesadaran: "Tingkat kesadaran",
};

const ukuranTerakhir = (riwayat: readonly IGDVitalSigns[], ukuran: "beratBadan" | "tinggiBadan"): string =>
  String(riwayat.find((v) => v[ukuran])?.[ukuran] ?? "");

export const isianBaru = (riwayat: readonly IGDVitalSigns[]): IsianVital => ({
  tdS: "", tdD: "", nadi: "", rr: "", suhu: "", spo2: "", gcsE: "", gcsV: "", gcsM: "", nyeri: "", kesadaran: "",
  bb: ukuranTerakhir(riwayat, "beratBadan"),
  tb: ukuranTerakhir(riwayat, "tinggiBadan"),
});

export const belumDiisi = (isian: IsianVital): string[] =>
  (Object.keys(WAJIB) as (keyof typeof WAJIB)[]).filter((k) => isian[k].trim() === "").map((k) => WAJIB[k]);

export function pengukuranDariIsian(isian: IsianVital): Pengukuran | null {
  if (isian.kesadaran === "" || belumDiisi(isian).length > 0) return null;
  return {
    statusKesadaran: isian.kesadaran,
    vitalSigns: {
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
    },
  };
}
