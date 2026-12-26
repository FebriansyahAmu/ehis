import { lewatKedaluwarsa } from "@/lib/inventory/bagiBatch";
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
  tanggal: string;
  sumberObat?: string;
  jumlah?: number;
  tempatId?: string;
  batch?: { kedaluwarsa: string | null };
  sisa?: { jenis: "Habis" | "Dibuang"; cara?: string };
  catatan?: string;
}

interface ObatDicatat {
  narkotika: boolean;
  isHAM: boolean;
  satuan: string;
}

const diberikan = ({ status }: Pick<Pemakaian, "status">): boolean => status === "Diberikan";

export const obatTerpakai = (p: Pick<Pemakaian, "status" | "sisa">): boolean => diberikan(p) || p.sisa?.jenis === "Dibuang";

export const dariRuangan = (sumber: string | null | undefined): boolean => DARI_RUANGAN.some((s) => s === sumber);

export const perluJumlah = (p: Pick<Pemakaian, "status" | "sisa" | "sumberObat">): boolean => obatTerpakai(p) && dariRuangan(p.sumberObat);

export const batchLewat = ({ tanggal, batch }: Pick<Pemakaian, "tanggal" | "batch">): boolean =>
  lewatKedaluwarsa(batch?.kedaluwarsa ?? null, tanggal);

export function keperluanPetugasKedua(p: Pick<Pemakaian, "status" | "sisa">, { isHAM }: Pick<ObatDicatat, "isHAM">): string | null {
  const dibuang = p.sisa?.jenis === "Dibuang";
  if (diberikan(p) && isHAM) return dibuang ? "pemberian obat High Alert dan pembuangan sisanya" : "pemberian obat High Alert";
  return dibuang ? "pembuangan sisa obat" : null;
}

export interface GalatPemakaian {
  jumlah: string | null;
  batch: string | null;
  sisa: string | null;
  catatan: string | null;
}

function galatSisa(p: Pemakaian, { narkotika }: Pick<ObatDicatat, "narkotika">): string | null {
  if (narkotika && diberikan(p) && !p.sisa) return "Pilih apakah obatnya habis terpakai atau ada sisa yang dibuang";
  return !diberikan(p) && p.sisa?.jenis === "Habis" ? "Obat yang tidak diberikan tidak bisa dicatat habis terpakai" : null;
}

function galatCatatan(p: Pemakaian): string | null {
  if (p.catatan?.trim()) return null;
  if (p.sisa?.cara === "Lainnya") return "Tulis cara membuangnya di catatan";
  return diberikan(p) && perluJumlah(p) && batchLewat(p)
    ? "Batch ini sudah kedaluwarsa. Bila terlanjur diberikan, tulis kejadiannya di catatan dan laporkan ke dokter"
    : null;
}

export const galatPemakaian = (p: Pemakaian, obat: ObatDicatat): GalatPemakaian => ({
  jumlah: perluJumlah(p) && !p.jumlah ? `Isi berapa ${obat.satuan} yang diambil dari ruangan` : null,
  batch: perluJumlah(p) && p.tempatId && (obat.narkotika || obat.isHAM) && !p.batch ? "Isi nomor batch yang tertulis di kemasannya" : null,
  sisa: galatSisa(p, obat),
  catatan: galatCatatan(p),
});
