import type { SumberObat } from "@/lib/mar/sumberObat";

export const TEMPAT_OBAT = ["Troli_Emergensi", "Stok_Ruangan"] as const;
export type JenisTempatObat = (typeof TEMPAT_OBAT)[number];

export const LOKASI_FARMASI = ["Farmasi", "Gudang_Farmasi"] as const;

export const JENIS_TEMPAT: Partial<Record<SumberObat, JenisTempatObat>> = {
  TroliEmergensi: "Troli_Emergensi",
  StokRuangan: "Stok_Ruangan",
};

export const tempatObat = (jenisRuangan: string): boolean => (TEMPAT_OBAT as readonly string[]).includes(jenisRuangan);

export const tempatStok = (jenisRuangan: string): boolean =>
  tempatObat(jenisRuangan) || (LOKASI_FARMASI as readonly string[]).includes(jenisRuangan);
