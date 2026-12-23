import type { LayananLoket } from "@/lib/schemas/antrean/nilai";

const SEBUTAN: Record<LayananLoket, string> = { Admisi: "Loket", Farmasi: "Loket farmasi" };

export const namaLoket = (layanan: LayananLoket, ke: number): string => `${SEBUTAN[layanan]} ${ke}`;

export const formatNomor = (awalan: string, angka: number): string => `${awalan}-${String(angka).padStart(2, "0")}`;

const hurufKe = (i: number): string =>
  (i < 26 ? "" : hurufKe(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));

export function hurufKosong(terpakai: readonly string[]): string {
  let i = 0;
  while (terpakai.includes(hurufKe(i))) i += 1;
  return hurufKe(i);
}

export const rapikanHuruf = (teks: string): string =>
  teks
    .replace(/[^A-Za-z]/g, "")
    .slice(0, 2)
    .toUpperCase();
