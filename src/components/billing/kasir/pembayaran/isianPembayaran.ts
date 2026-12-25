import type { PaymentInput } from "@/lib/api/billing/invoice";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { fmtRupiah, type MetodeBayar, type PaymentKategori } from "../../invoice/invoiceShared";

export type ModeBayar = "bayar" | "refund";

export interface IsianBayar {
  metode: MetodeBayar;
  nominal: string | null;
  bank: string;
  noRef: string;
  catatan: string;
}

export interface IsianDeposit extends IsianBayar {
  los: number;
}

export interface BatasNominal {
  maks: number;
  sebutan: string;
}

export type MedanBayar = "nominal" | "bank" | "noRef";
export type GalatBayar = Partial<Record<MedanBayar, string>>;

export const DAFTAR_BANK = ["BCA", "Mandiri", "BNI", "BRI", "BSI", "CIMB"] as const;
export const URUTAN_MEDAN: readonly MedanBayar[] = ["nominal", "bank", "noRef"];

export const DRAF_BAYAR = jenisDraf<IsianBerdasar<IsianBayar>>("pembayaran", "Pembayaran");
export const DRAF_REFUND = jenisDraf<IsianBerdasar<IsianBayar>>("pengembalian-uang", "Pengembalian uang");
export const DRAF_DEPOSIT = jenisDraf<IsianBerdasar<IsianDeposit>>("deposit-awal", "Deposit awal");

export const hanyaAngka = (teks: string): string => teks.replace(/\D/g, "");
export const keNominal = (teks: string): number => Number(hanyaAngka(teks));

export const perluBank = (metode: MetodeBayar): boolean => metode === "Transfer" || metode === "EDC";
export const perluNoRef = (metode: MetodeBayar): boolean => perluBank(metode) || metode === "QRIS";

export const BAYAR_KOSONG: IsianBayar = { metode: "Tunai", nominal: null, bank: "", noRef: "", catatan: "" };

export const depositKosong = (los: number): IsianDeposit => ({ ...BAYAR_KOSONG, los });

export const nominalBerlaku = ({ nominal }: IsianBayar, saran: number): number =>
  nominal === null ? saran : keNominal(nominal);

export const pilihMetode = (metode: MetodeBayar): Partial<IsianBayar> => ({ metode, bank: "", noRef: "" });

function periksaNominal(nominal: number, batas?: BatasNominal): string | undefined {
  if (nominal <= 0) return "Isi nominal lebih dari Rp 0";
  if (batas && nominal > batas.maks) return `Paling banyak ${fmtRupiah(batas.maks)}, sebesar ${batas.sebutan}`;
  return undefined;
}

export function periksaBayar({ metode, bank, noRef }: IsianBayar, nominal: number, batas?: BatasNominal): GalatBayar {
  return {
    nominal: periksaNominal(nominal, batas),
    bank: perluBank(metode) && !bank ? "Pilih banknya" : undefined,
    noRef: perluNoRef(metode) && !noRef.trim() ? `Isi nomor referensi ${metode}` : undefined,
  };
}

export const medanPertamaSalah = (galat: GalatBayar): MedanBayar | undefined => URUTAN_MEDAN.find((m) => galat[m]);

export function susunKiriman(
  { metode, bank, noRef, catatan }: IsianBayar,
  { nominal, kategori, shiftId }: { nominal: number; kategori: PaymentKategori; shiftId: string },
): PaymentInput {
  return {
    metode,
    kategori,
    nominal,
    shiftId,
    source: kategori === "Deposit" ? undefined : "Quick",
    bank: (perluBank(metode) && bank) || undefined,
    noRef: (perluNoRef(metode) && noRef.trim()) || undefined,
    catatan: catatan.trim() || undefined,
  };
}
