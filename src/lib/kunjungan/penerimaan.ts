export interface KeadaanTerima {
  unit: string;
  status: string;
  callState: string | null;
  hari: string;
}

export const hariTerlewat = ({ unit, hari }: Pick<KeadaanTerima, "unit" | "hari">, hariIni: string): boolean =>
  unit === "RawatJalan" && hari < hariIni;

export function bisaDiterima(k: KeadaanTerima, hariIni: string): boolean {
  const terlewat = hariTerlewat(k, hariIni);
  if (k.status === "Queued") return k.callState === "Dipanggil" || terlewat;
  return k.status === "Registered" && (k.unit !== "RawatJalan" || terlewat);
}
