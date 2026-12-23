import type { KelompokPasien } from "@/lib/schemas/antrean/nilai";

export interface CalonLoket {
  id: string;
  huruf: string;
  kelompok: readonly string[];
  poli: readonly string[];
  menunggu: number;
  buka: boolean;
}

export interface TujuanLoket {
  kelompok: KelompokPasien;
  poliId: string | null;
}

function menurutKelompok<T extends CalonLoket>(calon: readonly T[], kelompok: KelompokPasien): (readonly T[])[] {
  return [
    calon.filter((l) => l.kelompok.includes(kelompok)),
    calon.filter((l) => !l.kelompok.includes("Prioritas")),
    calon,
  ];
}

export function pilihLoket<T extends CalonLoket>(calon: readonly T[], { kelompok, poliId }: TujuanLoket): T | null {
  const dibuka = calon.filter((l) => l.buka);
  const tingkat = [dibuka, calon].flatMap((daftar) => [
    ...menurutKelompok(daftar.filter((l) => poliId !== null && l.poli.includes(poliId)), kelompok),
    ...menurutKelompok(daftar, kelompok),
  ]);
  const layak = tingkat.find((t) => t.length > 0) ?? [];
  return layak.reduce<T | null>((a, b) => (a === null || b.menunggu < a.menunggu ? b : a), null);
}
