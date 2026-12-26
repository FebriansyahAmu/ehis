import type { CaraBuang } from "@/lib/mar/sisaObat";
import type { MarEntryDTO, SisaObatInput } from "@/lib/schemas/mar/mar";

export type JenisSisa = SisaObatInput["jenis"];

export interface IsianSisa {
  jenis: JenisSisa | null;
  jumlah: string;
  satuan: string;
  cara: CaraBuang | null;
}

export interface GalatBuang {
  jumlah: string | null;
  cara: string | null;
}

const TANPA_GALAT: GalatBuang = { jumlah: null, cara: null };

export const satuanSisa = (satuanObat: string): string[] => [...new Set(["ml", "mg", "mcg", satuanObat])];

export function sisaAwal(sisa: MarEntryDTO["sisa"]): IsianSisa {
  if (sisa?.jenis !== "Dibuang") return { jenis: sisa?.jenis ?? null, jumlah: "", satuan: "ml", cara: null };
  return { ...sisa, jumlah: String(sisa.jumlah).replace(".", ",") };
}

const angka = (teks: string): number => Number(teks.trim().replace(",", ".") || NaN);

export function toSisa({ jenis, jumlah, satuan, cara }: IsianSisa, diberikan: boolean): SisaObatInput | undefined {
  if (jenis === "Habis") return diberikan ? { jenis } : undefined;
  return jenis === "Dibuang" ? { jenis, jumlah: angka(jumlah), satuan, cara: cara as CaraBuang } : undefined;
}

export function galatBuang({ jenis, jumlah, cara }: IsianSisa): GalatBuang {
  if (jenis !== "Dibuang") return TANPA_GALAT;
  return {
    jumlah: angka(jumlah) > 0 ? null : "Isi berapa yang dibuang, misalnya 0,5",
    cara: cara ? null : "Pilih cara membuangnya",
  };
}
