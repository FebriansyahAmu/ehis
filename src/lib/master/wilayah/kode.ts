export const POLA_KODE_WILAYAH = /^\d{2}(?:\.\d{2}(?:\.\d{2}(?:\.\d{4})?)?)?$/;

const POLA_KODE_DATAR = /^\d{2}(?:\d{2}(?:\d{2}(?:\d{4})?)?)?$/;

export const TINGKAT = [1, 2, 3, 4] as const;
export type Tingkat = (typeof TINGKAT)[number];
export const TINGKAT_TERDALAM: Tingkat = 4;

export const kodeWilayahSah = (kode: string | null | undefined): kode is string => !!kode && POLA_KODE_WILAYAH.test(kode);

export const kodeWilayahAlamatSah = (kode: string): boolean => kode === "" || POLA_KODE_WILAYAH.test(kode) || POLA_KODE_DATAR.test(kode);

export function jalurKode(kode: string): string[] {
  if (!kode) return [];
  const ruas = kode.split(".");
  return ruas.map((_, i) => ruas.slice(0, i + 1).join("."));
}

export const tingkatKode = (kode: string): number => jalurKode(kode).length;

export const indukKode = (kode: string): string => kode.slice(0, Math.max(0, kode.lastIndexOf(".")));

export const ruasKode = (kode: string): string => kode.slice(kode.lastIndexOf(".") + 1);

export const indukKolom = (kode: string): string[] => ["", ...jalurKode(kode).filter((k) => tingkatKode(k) < TINGKAT_TERDALAM)];
