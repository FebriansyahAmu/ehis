import { formatNomor } from "./loketAntrean";

interface NomorDatang {
  awalan: string;
  angka: number;
}

interface NomorPoli {
  poliAwalan: string | null;
  poliAngka: number | null;
}

export const nomorDatang = ({ awalan, angka }: NomorDatang): string => formatNomor(awalan, angka);

export const nomorPoli = ({ poliAwalan, poliAngka }: NomorPoli): string | null =>
  poliAwalan && poliAngka ? formatNomor(poliAwalan, poliAngka) : null;

export const nomorBerlaku = (a: NomorDatang & NomorPoli): string => nomorPoli(a) ?? nomorDatang(a);

export const nomorTampil = (a: { nomor: string; nomorPoli: string | null }): string => a.nomorPoli ?? a.nomor;
