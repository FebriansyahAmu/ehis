const BELUM_DIKERJAKAN = ["Menunggu", "Dikembalikan"];

export const statusBisaDibatalkan = (unit: string): string[] =>
  unit === "RawatJalan" ? [...BELUM_DIKERJAKAN, "Diterima"] : BELUM_DIKERJAKAN;
