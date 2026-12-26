import type { SumberObat } from "./sumberObat";

export const CARA_BUANG = ["SaluranAir", "WadahLimbah", "Lainnya"] as const;
export type CaraBuang = (typeof CARA_BUANG)[number];

export const LABEL_BUANG: Record<CaraBuang, string> = {
  SaluranAir: "Dibuang ke saluran air",
  WadahLimbah: "Wadah limbah farmasi",
  Lainnya: "Cara lain, tulis di catatan",
};

const DARI_RUANGAN: readonly SumberObat[] = ["TroliEmergensi", "StokRuangan"];

interface Pemakaian {
  status: string;
  sumberObat?: string;
  jumlah?: number;
  sisa?: { jenis: "Habis" | "Dibuang"; cara?: string };
  catatan?: string;
}

interface ObatDicatat {
  narkotika: boolean;
  isHAM: boolean;
  satuan: string;
}

const diberikan = ({ status }: Pemakaian): boolean => status === "Diberikan";

export const obatTerpakai = (p: Pemakaian): boolean => diberikan(p) || p.sisa?.jenis === "Dibuang";

export const dariRuangan = (sumber: string | undefined): boolean => DARI_RUANGAN.some((s) => s === sumber);

export const perluJumlah = (p: Pemakaian): boolean => obatTerpakai(p) && dariRuangan(p.sumberObat);

export function keperluanPetugasKedua(p: Pemakaian, { isHAM }: Pick<ObatDicatat, "isHAM">): string | null {
  const dibuang = p.sisa?.jenis === "Dibuang";
  if (diberikan(p) && isHAM) return dibuang ? "pemberian obat High Alert dan pembuangan sisanya" : "pemberian obat High Alert";
  return dibuang ? "pembuangan sisa obat" : null;
}

export interface GalatPemakaian {
  jumlah: string | null;
  sisa: string | null;
  catatan: string | null;
}

function galatSisa(p: Pemakaian, { narkotika }: ObatDicatat): string | null {
  if (narkotika && diberikan(p) && !p.sisa) return "Pilih apakah obatnya habis terpakai atau ada sisa yang dibuang";
  return !diberikan(p) && p.sisa?.jenis === "Habis" ? "Obat yang tidak diberikan tidak bisa dicatat habis terpakai" : null;
}

export const galatPemakaian = (p: Pemakaian, obat: ObatDicatat): GalatPemakaian => ({
  jumlah: perluJumlah(p) && !p.jumlah ? `Isi berapa ${obat.satuan} yang diambil dari ruangan` : null,
  sisa: galatSisa(p, obat),
  catatan: p.sisa?.cara === "Lainnya" && !p.catatan?.trim() ? "Tulis cara membuangnya di catatan" : null,
});
