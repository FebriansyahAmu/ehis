export const KATEGORI_OBAT = ["Reguler", "Narkotika", "Psikotropika"] as const;
export type KategoriObat = (typeof KATEGORI_OBAT)[number];

export function kategoriGolongan(golongan: string | null | undefined): KategoriObat {
  if (golongan?.startsWith("Narkotika")) return "Narkotika";
  return golongan?.startsWith("Psikotropika") ? "Psikotropika" : "Reguler";
}

export const narkotikaPsikotropika = (kategori: string): boolean => kategori === "Narkotika" || kategori === "Psikotropika";
