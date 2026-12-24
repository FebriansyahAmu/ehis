import { AWALAN_FARMASI, formatNomor } from "./loketAntrean";

const DIGIT_FARMASI = 3;

interface NomorDatang {
  awalan: string;
  angka: number;
}

interface NomorPoli {
  poliAwalan: string | null;
  poliAngka: number | null;
}

interface NomorFarmasi {
  farmasiAngka: number | null;
}

export const nomorDatang = ({ awalan, angka }: NomorDatang): string => formatNomor(awalan, angka);

export const nomorPoli = ({ poliAwalan, poliAngka }: NomorPoli): string | null =>
  poliAwalan && poliAngka ? formatNomor(poliAwalan, poliAngka) : null;

export const nomorFarmasi = ({ farmasiAngka }: NomorFarmasi): string | null =>
  farmasiAngka ? formatNomor(AWALAN_FARMASI, farmasiAngka, DIGIT_FARMASI) : null;

export const nomorDiPoli = (a: NomorDatang & NomorPoli): string => nomorPoli(a) ?? nomorDatang(a);

export const nomorBerlaku = (a: NomorDatang & NomorPoli & NomorFarmasi): string => nomorFarmasi(a) ?? nomorDiPoli(a);

export const nomorTampil = (a: { nomor: string; nomorPoli: string | null; nomorFarmasi: string | null }): string =>
  a.nomorFarmasi ?? a.nomorPoli ?? a.nomor;
