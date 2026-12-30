export const JENIS_INTENSIF = ["ICU", "HCU", "ICCU", "NICU", "PICU", "Intensif_Lain"] as const;
export type JenisIntensif = (typeof JENIS_INTENSIF)[number];

export const KELAS_BANGSAL = ["VIP", "Kelas_1", "Kelas_2", "Kelas_3"] as const;
export const KELAS_KHUSUS = [...JENIS_INTENSIF, "Isolasi"] as const;
export const KELAS_RAWAT = [...KELAS_BANGSAL, ...KELAS_KHUSUS] as const;
export type KelasKhusus = (typeof KELAS_KHUSUS)[number];
export type KelasRawat = (typeof KELAS_RAWAT)[number];

export const JENIS_INAP = ["Rawat_Inap", ...KELAS_KHUSUS] as const;

export const JENIS_RUANGAN = [
  "Rawat_Inap", "Rawat_Jalan", ...KELAS_KHUSUS, "IGD", "OK", "Laboratorium", "Radiologi",
  "Farmasi", "Gudang_Farmasi", "Gudang", "Troli_Emergensi", "Stok_Ruangan",
] as const;
export const JENIS_LAMA = ["Penunjang"] as const;
export type JenisRuangan = (typeof JENIS_RUANGAN)[number] | (typeof JENIS_LAMA)[number];

export const KETERANGAN_INTENSIF: Record<JenisIntensif, string> = {
  ICU: "Perawatan intensif dewasa",
  HCU: "Pemantauan ketat, di antara ICU dan bangsal",
  ICCU: "Perawatan intensif jantung",
  NICU: "Perawatan intensif bayi baru lahir",
  PICU: "Perawatan intensif anak",
  Intensif_Lain: "Misalnya perawatan intensif stroke atau luka bakar",
};

const LABEL_KHUSUS: Record<KelasKhusus, string> = {
  ICU: "ICU",
  HCU: "HCU",
  ICCU: "ICCU (jantung)",
  NICU: "NICU (bayi baru lahir)",
  PICU: "PICU (anak)",
  Intensif_Lain: "Intensif lain",
  Isolasi: "Isolasi",
};

export const LABEL_KELAS: Record<KelasRawat, string> = {
  VIP: "VIP",
  Kelas_1: "Kelas 1",
  Kelas_2: "Kelas 2",
  Kelas_3: "Kelas 3",
  ...LABEL_KHUSUS,
  ICCU: "ICCU",
  NICU: "NICU",
  PICU: "PICU",
};

export const LABEL_JENIS_RUANGAN: Record<JenisRuangan, string> = {
  ...LABEL_KHUSUS,
  Rawat_Inap: "Rawat Inap",
  Rawat_Jalan: "Rawat Jalan / Poli",
  IGD: "IGD",
  OK: "Kamar Operasi",
  Penunjang: "Penunjang (lama)",
  Laboratorium: "Laboratorium",
  Radiologi: "Radiologi",
  Farmasi: "Farmasi / Depo Obat",
  Gudang_Farmasi: "Gudang Farmasi",
  Gudang: "Gudang / Logistik",
  Troli_Emergensi: "Troli Emergensi",
  Stok_Ruangan: "Stok Obat Ruangan",
};

function anggota<T extends string>(daftar: readonly T[]) {
  const isi: ReadonlySet<string> = new Set(daftar);
  return (kode: string | null | undefined): kode is T => kode != null && isi.has(kode);
}

export const ruangIntensif = anggota(JENIS_INTENSIF);
export const ruangInap = anggota(JENIS_INAP);
export const kelasKhusus = anggota(KELAS_KHUSUS);
export const kelasRawat = anggota(KELAS_RAWAT);

const KELAS_BAWAAN: KelasRawat = "Kelas_3";

export function kelasRuangan({ locationType, kelas }: { locationType: string; kelas: string | null | undefined }): KelasRawat | null {
  if (kelasKhusus(locationType)) return locationType;
  if (!ruangInap(locationType)) return null;
  return kelasRawat(kelas) ? kelas : KELAS_BAWAAN;
}

export const hariIcu = (kelas: string | null | undefined, hcuDihitung: boolean): boolean =>
  ruangIntensif(kelas) && (kelas !== "HCU" || hcuDihitung);

export const labelKelas = (kelas: string): string => (kelasRawat(kelas) ? LABEL_KELAS[kelas] : kelas.replaceAll("_", " "));

export const urutanTarifKhusus = (kelas: string): string[] => (ruangIntensif(kelas) && kelas !== "ICU" ? [kelas, "ICU"] : [kelas]);
