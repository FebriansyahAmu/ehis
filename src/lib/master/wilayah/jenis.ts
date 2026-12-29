import { indukKode, ruasKode, tingkatKode, type Tingkat } from "./kode";

export const LABEL_TINGKAT: Record<Tingkat, string> = {
  1: "Provinsi",
  2: "Kabupaten/Kota",
  3: "Kecamatan",
  4: "Desa/Kelurahan",
};

export const SATUAN_ANAK: Record<number, string> = { 1: "kab/kota", 2: "kecamatan", 3: "desa/kel." };

const RUAS_KOTA_AWAL = 71;

const JENIS_DESA: Record<string, string> = { 1: "Kelurahan", 2: "Desa", 3: "Desa adat" };

const PULAU: Record<string, string> = {
  1: "Sumatera",
  2: "Sumatera",
  3: "Jawa",
  5: "Bali dan Nusa Tenggara",
  6: "Kalimantan",
  7: "Sulawesi",
  8: "Maluku",
  9: "Papua",
};

export function jenisWilayah(kode: string): string {
  const ruas = ruasKode(kode);
  switch (tingkatKode(kode)) {
    case 1:
      return "Provinsi";
    case 2:
      return Number(ruas) >= RUAS_KOTA_AWAL ? "Kota" : "Kabupaten";
    case 3:
      return "Kecamatan";
    default:
      return JENIS_DESA[ruas[0]] ?? "Desa";
  }
}

export interface KelompokWilayah<T> {
  label: string | null;
  isi: T[];
}

function labelKelompok(kode: string): string | null {
  if (!indukKode(kode)) return PULAU[kode[0]] ?? "Lainnya";
  return tingkatKode(kode) === 3 ? null : jenisWilayah(kode);
}

export function kelompokkanWilayah<T extends { kode: string }>(daftar: readonly T[]): KelompokWilayah<T>[] {
  const kelompok = new Map<string | null, T[]>();
  for (const wilayah of daftar) {
    const label = labelKelompok(wilayah.kode);
    const isi = kelompok.get(label);
    if (isi) isi.push(wilayah);
    else kelompok.set(label, [wilayah]);
  }
  return [...kelompok].map(([label, isi]) => ({ label, isi }));
}
