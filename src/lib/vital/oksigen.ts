export const UDARA_RUANG = 21;

export const ALIRAN_KANUL = [1, 2, 3, 4, 5, 6] as const;

export const fio2Kanul = (literPerMenit: number): number => 20 + literPerMenit * 4;

export interface RentangTarget {
  min: number;
  maks: number | null;
}

const SELISIH_KRITIS = 3;
const MAKS_TANPA_PERINGATAN = 98;

export function nilaiTargetSpo2(spo2: number, { min, maks }: RentangTarget): { arah: "bawah" | "atas"; tingkat: "waspada" | "kritis" } | null {
  if (spo2 < min) return { arah: "bawah", tingkat: spo2 <= min - SELISIH_KRITIS ? "kritis" : "waspada" };
  return maks !== null && maks < MAKS_TANPA_PERINGATAN && spo2 > maks ? { arah: "atas", tingkat: "waspada" } : null;
}
