import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { ModeBayar } from "./pembayaran/isianPembayaran";

export interface PilihanTagihan {
  id: string;
  mode: ModeBayar;
}

export function tautanBayar(alamat: Pick<URLSearchParams, "get">): PilihanTagihan | null {
  const id = alamat.get("invoice");
  return id ? { id, mode: alamat.get("mode") === "refund" ? "refund" : "bayar" } : null;
}

export interface LayarBayar {
  cari: string;
  pilihan: PilihanTagihan | null;
}

export interface LayarDeposit {
  cari: string;
  pilihan: string | null;
}

export const BAYAR_AWAL: LayarBayar = { cari: "", pilihan: null };
export const DEPOSIT_AWAL: LayarDeposit = { cari: "", pilihan: null };

export const INGATAN_BAYAR = makeIngatan<LayarBayar>({ maks: 1 });
export const INGATAN_DEPOSIT = makeIngatan<LayarDeposit>({ maks: 1 });
