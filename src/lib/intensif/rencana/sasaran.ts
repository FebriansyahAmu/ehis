import { tulisRass, RASS_TERENDAH, RASS_TERTINGGI } from "@/lib/intensif/pantau/isi";
import { nilaiTargetSpo2 } from "@/lib/vital/oksigen";

export const UKURAN_SASARAN = ["map", "spo2", "rass", "tidal", "dorong"] as const;
export type UkuranSasaran = (typeof UKURAN_SASARAN)[number];

export interface RentangSasaran {
  min: number | null;
  maks: number | null;
}
export type Sasaran = Record<UkuranSasaran, RentangSasaran | null>;

export const TANPA_SASARAN: Sasaran = { map: null, spo2: null, rass: null, tidal: null, dorong: null };

interface SifatSasaran {
  nama: string;
  satuan: string;
  batas: readonly [number, number];
  wajib: "min" | "maks";
  hanyaMaks?: true;
  tulis: (nilai: number) => string;
}

export const SIFAT_SASARAN: Record<UkuranSasaran, SifatSasaran> = {
  map: { nama: "MAP", satuan: "mmHg", batas: [20, 150], wajib: "min", tulis: String },
  spo2: { nama: "SpO₂", satuan: "%", batas: [70, 100], wajib: "min", tulis: String },
  rass: { nama: "RASS", satuan: "", batas: [RASS_TERENDAH, RASS_TERTINGGI], wajib: "min", tulis: tulisRass },
  tidal: { nama: "Volume tidal", satuan: "mL/kg", batas: [3, 12], wajib: "maks", tulis: String },
  dorong: { nama: "Tekanan dorong", satuan: "cmH₂O", batas: [5, 30], wajib: "maks", hanyaMaks: true, tulis: String },
};

export function ukuranDitampilkan(sasaran: Sasaran, { dewasa, berventilator }: { dewasa: boolean; berventilator: boolean }): UkuranSasaran[] {
  const berlaku: Record<UkuranSasaran, boolean> = { map: true, spo2: true, rass: dewasa, tidal: dewasa && berventilator, dorong: berventilator };
  return UKURAN_SASARAN.filter((ukuran) => berlaku[ukuran] || sasaran[ukuran] !== null);
}

const BATAS_KURANG = { min: "Isi batas bawahnya juga", maks: "Isi batas atasnya juga" } as const;

export function galatRentang(ukuran: UkuranSasaran, rentang: RentangSasaran): string | null {
  const { nama, batas: [terendah, tertinggi], wajib, hanyaMaks, tulis } = SIFAT_SASARAN[ukuran];
  const { min, maks } = rentang;
  if (rentang[wajib] === null) return BATAS_KURANG[wajib];
  if (hanyaMaks && min !== null) return `${nama} hanya memakai batas atas`;
  if ([min, maks].some((nilai) => nilai !== null && (!Number.isInteger(nilai) || nilai < terendah || nilai > tertinggi))) {
    return `${nama} ${tulis(terendah)} sampai ${tulis(tertinggi)}, tanpa koma`;
  }
  if (ukuran === "rass") return min === null || maks === null || maks < min ? "Pilih dari yang lebih dalam ke yang lebih sadar" : null;
  return min !== null && maks !== null && maks <= min ? "Batas atasnya harus lebih tinggi" : null;
}

export function tulisRentang(ukuran: UkuranSasaran, { min, maks }: RentangSasaran): string {
  const { tulis } = SIFAT_SASARAN[ukuran];
  if (min === null) return maks === null ? "" : `maksimal ${tulis(maks)}`;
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

type Penilai = (nilai: number, rentang: RentangSasaran) => LuarSasaran | null;

const diBawah = (nilai: number, { min }: RentangSasaran): boolean => min !== null && nilai < min;
const diAtas = (nilai: number, { maks }: RentangSasaran): boolean => maks !== null && nilai > maks;

const menurutBatas = (tingkatBawah: LuarSasaran["tingkat"]): Penilai => (nilai, rentang) => {
  if (diBawah(nilai, rentang)) return { tingkat: tingkatBawah, ket: `Di bawah sasaran ${rentang.min}` };
  return diAtas(nilai, rentang) ? { tingkat: "waspada", ket: `Di atas sasaran ${rentang.maks}` } : null;
};

const PENILAI: Record<UkuranSasaran, Penilai> = {
  map: menurutBatas("kritis"),
  spo2: (nilai, { min, maks }) => {
    const hasil = min === null ? null : nilaiTargetSpo2(nilai, { min, maks });
    return hasil && { tingkat: hasil.tingkat, ket: hasil.arah === "bawah" ? `Di bawah sasaran ${min}` : `Di atas sasaran ${maks}` };
  },
  rass: (nilai, rentang) => {
    if (diBawah(nilai, rentang)) return { tingkat: "waspada", ket: `Lebih dalam dari sasaran ${tulisRentang("rass", rentang)}` };
    return diAtas(nilai, rentang) ? { tingkat: "waspada", ket: `Lebih gelisah dari sasaran ${tulisRentang("rass", rentang)}` } : null;
  },
  tidal: menurutBatas("waspada"),
  dorong: menurutBatas("waspada"),
};

export const luarSasaran = (ukuran: UkuranSasaran, nilai: number | null, sasaran: Sasaran | undefined): LuarSasaran | null => {
  const rentang = sasaran?.[ukuran];
  return rentang && nilai !== null ? PENILAI[ukuran](nilai, rentang) : null;
};
