import type { KelompokPasien } from "@/lib/schemas/antrean/nilai";

export interface CalonLoket {
  id: string;
  huruf: string;
  kelompok: readonly string[];
  menunggu: number;
  buka: boolean;
}

function menurutKelompok<T extends CalonLoket>(calon: readonly T[], kelompok: KelompokPasien): (readonly T[])[] {
  return [
    calon.filter((l) => l.kelompok.includes(kelompok)),
    calon.filter((l) => !l.kelompok.includes("Prioritas")),
    calon,
  ];
}

export function pilihLoket<T extends CalonLoket>(calon: readonly T[], kelompok: KelompokPasien): T | null {
  const dibuka = calon.filter((l) => l.buka);
  const tingkat = [...menurutKelompok(dibuka, kelompok), ...menurutKelompok(calon, kelompok)];
  const layak = tingkat.find((t) => t.length > 0) ?? [];
  return layak.reduce<T | null>((a, b) => (a === null || b.menunggu < a.menunggu ? b : a), null);
}
