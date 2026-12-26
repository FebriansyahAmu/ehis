const LABEL: Record<number, string> = { 420: "WIB", 480: "WITA", 540: "WIT" };

function jamMenit(menit: number): { jam: number; sisa: number } {
  const mutlak = Math.abs(menit);
  return { jam: Math.floor(mutlak / 60), sisa: mutlak % 60 };
}

export function labelZona(menit: number): string {
  if (LABEL[menit]) return LABEL[menit];
  const { jam, sisa } = jamMenit(menit);
  return `UTC${menit < 0 ? "-" : "+"}${jam}${sisa ? `:${String(sisa).padStart(2, "0")}` : ""}`;
}

export function sebutSelisih(menit: number): string {
  const { jam, sisa } = jamMenit(menit);
  return [jam && `${jam} jam`, sisa && `${sisa} menit`].filter(Boolean).join(" ");
}

export const menitPerangkat = (saat: Date = new Date()): number => 0 - saat.getTimezoneOffset();

export const labelPerangkat = (saat?: Date): string => labelZona(menitPerangkat(saat));
