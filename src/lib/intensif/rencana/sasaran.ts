import { tulisRass, RASS_TERENDAH, RASS_TERTINGGI } from "@/lib/intensif/pantau/isi";
import { nilaiTargetSpo2, type RentangTarget } from "@/lib/vital/oksigen";

export const UKURAN_SASARAN = ["map", "rass", "spo2"] as const;
export type UkuranSasaran = (typeof UKURAN_SASARAN)[number];

export type RentangSasaran = RentangTarget;
export type Sasaran = Record<UkuranSasaran, RentangSasaran | null>;

export const TANPA_SASARAN: Sasaran = { map: null, rass: null, spo2: null };

interface SifatSasaran {
  nama: string;
  satuan: string;
  batas: readonly [number, number];
  tulis: (nilai: number) => string;
}

export const SIFAT_SASARAN: Record<UkuranSasaran, SifatSasaran> = {
  map: { nama: "MAP", satuan: "mmHg", batas: [20, 150], tulis: String },
  rass: { nama: "RASS", satuan: "", batas: [RASS_TERENDAH, RASS_TERTINGGI], tulis: tulisRass },
  spo2: { nama: "SpO₂", satuan: "%", batas: [70, 100], tulis: String },
};

export function galatRentang(ukuran: UkuranSasaran, { min, maks }: RentangSasaran): string | null {
  const { nama, batas: [terendah, tertinggi], tulis } = SIFAT_SASARAN[ukuran];
  if ([min, maks ?? min].some((nilai) => !Number.isInteger(nilai) || nilai < terendah || nilai > tertinggi)) {
    return `${nama} ${tulis(terendah)} sampai ${tulis(tertinggi)}, tanpa koma`;
  }
  if (ukuran === "rass") return maks === null || maks < min ? "Pilih dari yang lebih dalam ke yang lebih sadar" : null;
  return maks !== null && maks <= min ? "Batas atasnya harus lebih tinggi" : null;
}

export function tulisRentang(ukuran: UkuranSasaran, { min, maks }: RentangSasaran): string {
  const { tulis } = SIFAT_SASARAN[ukuran];
  if (maks === null) return `minimal ${tulis(min)}`;
  return min === maks ? tulis(min) : `${tulis(min)} sampai ${tulis(maks)}`;
}

export function tulisSasaran(ukuran: UkuranSasaran, rentang: RentangSasaran): string {
  const { satuan } = SIFAT_SASARAN[ukuran];
  return `${tulisRentang(ukuran, rentang)}${satuan && satuan !== "%" ? ` ${satuan}` : satuan}`;
}

export interface LuarSasaran {
  tingkat: "waspada" | "kritis";
  ket: string;
}

const PENILAI: Record<UkuranSasaran, (nilai: number, rentang: RentangSasaran) => LuarSasaran | null> = {
  map: (nilai, { min, maks }) => {
    if (nilai < min) return { tingkat: "kritis", ket: `Di bawah sasaran ${min}` };
    return maks !== null && nilai > maks ? { tingkat: "waspada", ket: `Di atas sasaran ${maks}` } : null;
  },
  rass: (nilai, rentang) => {
    const { min, maks } = rentang;
    if (nilai < min) return { tingkat: "waspada", ket: `Lebih dalam dari sasaran ${tulisRentang("rass", rentang)}` };
    return maks !== null && nilai > maks ? { tingkat: "waspada", ket: `Lebih gelisah dari sasaran ${tulisRentang("rass", rentang)}` } : null;
  },
  spo2: (nilai, rentang) => {
    const hasil = nilaiTargetSpo2(nilai, rentang);
    return hasil && { tingkat: hasil.tingkat, ket: hasil.arah === "bawah" ? `Di bawah sasaran ${rentang.min}` : `Di atas sasaran ${rentang.maks}` };
  },
};

export const luarSasaran = (ukuran: UkuranSasaran, nilai: number | null, sasaran: Sasaran | undefined): LuarSasaran | null => {
  const rentang = sasaran?.[ukuran];
  return rentang && nilai !== null ? PENILAI[ukuran](nilai, rentang) : null;
};
