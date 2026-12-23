import { STATUS_DI_FARMASI, type StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { formatNomor } from "./loketAntrean";

interface NomorDatang {
  awalan: string;
  angka: number;
}

interface NomorPoli {
  poliAwalan: string | null;
  poliAngka: number | null;
}

interface NomorFarmasi {
  farmasiAwalan: string | null;
  farmasiAngka: number | null;
}

const nomorAtauKosong = (awalan: string | null, angka: number | null): string | null =>
  awalan && angka ? formatNomor(awalan, angka) : null;

export const nomorDatang = ({ awalan, angka }: NomorDatang): string => formatNomor(awalan, angka);

export const nomorPoli = ({ poliAwalan, poliAngka }: NomorPoli): string | null => nomorAtauKosong(poliAwalan, poliAngka);

export const nomorFarmasi = ({ farmasiAwalan, farmasiAngka }: NomorFarmasi): string | null =>
  nomorAtauKosong(farmasiAwalan, farmasiAngka);

export const nomorFarmasiDitunggu = (a: NomorFarmasi & { status: string }): string | null =>
  STATUS_DI_FARMASI.includes(a.status as StatusAntrean) ? nomorFarmasi(a) : null;

export const nomorDiPoli = (a: NomorDatang & NomorPoli): string => nomorPoli(a) ?? nomorDatang(a);

export const nomorBerlaku = (a: NomorDatang & NomorPoli & NomorFarmasi): string => nomorFarmasi(a) ?? nomorDiPoli(a);

export const nomorTampil = (a: { nomor: string; nomorPoli: string | null; nomorFarmasi: string | null }): string =>
  a.nomorFarmasi ?? a.nomorPoli ?? a.nomor;
