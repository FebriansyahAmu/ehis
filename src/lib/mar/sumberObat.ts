export const SUMBER_OBAT = ["TroliEmergensi", "StokRuangan", "BawaanPasien"] as const;
export type SumberObat = (typeof SUMBER_OBAT)[number];

export const LABEL_SUMBER: Record<SumberObat, string> = {
  TroliEmergensi: "Troli emergensi",
  StokRuangan: "Stok ruangan",
  BawaanPasien: "Obat bawaan pasien",
};

export const labelSumber = (sumber: string | null | undefined): string => LABEL_SUMBER[sumber as SumberObat] ?? "";
