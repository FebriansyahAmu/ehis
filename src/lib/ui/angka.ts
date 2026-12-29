const ANGKA = new Intl.NumberFormat("id-ID");

export const angka = (n: number): string => ANGKA.format(n);
