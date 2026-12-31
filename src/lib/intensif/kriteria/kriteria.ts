import { samaIsi } from "@/lib/draf/gabungIsian";
import type { Batas } from "./batas";

export const ARAH = ["Masuk", "Keluar"] as const;
export type Arah = (typeof ARAH)[number];

export const KELOMPOK_KRITERIA = ["Napas", "Sirkulasi", "Saraf", "Ginjal", "Metabolik", "Kelahiran", "Umum"] as const;
export type KelompokKriteria = (typeof KELOMPOK_KRITERIA)[number];

export const LABEL_KELOMPOK: Record<KelompokKriteria, string> = {
  Napas: "Napas",
  Sirkulasi: "Jantung dan sirkulasi",
  Saraf: "Kesadaran dan saraf",
  Ginjal: "Ginjal",
  Metabolik: "Metabolik",
  Kelahiran: "Kelahiran",
  Umum: "Umum dan pemantauan",
};

export const SYARAT_ARAH: Record<Arah, string> = {
  Masuk: "Cukup satu terpenuhi",
  Keluar: "Semua harus terpenuhi",
};

export interface Kriteria {
  id: string;
  kelompok: KelompokKriteria;
  teks: string;
  batas: Batas | null;
  sumber: string;
}

export interface IsiKriteria {
  masuk: Kriteria[];
  keluar: Kriteria[];
}

export const daftarArah = <T>({ masuk, keluar }: { masuk: T[]; keluar: T[] }, arah: Arah): T[] => (arah === "Masuk" ? masuk : keluar);

export function perKelompok<T extends { kelompok: KelompokKriteria }>(daftar: readonly T[]): { kelompok: KelompokKriteria; isi: T[] }[] {
  return KELOMPOK_KRITERIA.map((kelompok) => ({ kelompok, isi: daftar.filter((k) => k.kelompok === kelompok) })).filter(({ isi }) => isi.length > 0);
}

export interface BedaVersi {
  ditambah: number;
  diubah: number;
  dihapus: number;
}

export function bedaVersi(lama: IsiKriteria, baru: IsiKriteria): BedaVersi {
  const semua = ({ masuk, keluar }: IsiKriteria) => new Map([...masuk.map((k) => [`m${k.id}`, k] as const), ...keluar.map((k) => [`k${k.id}`, k] as const)]);
  const [sebelum, sesudah] = [semua(lama), semua(baru)];
  const tetap = [...sesudah].filter(([kunci]) => sebelum.has(kunci));
  return {
    ditambah: sesudah.size - tetap.length,
    diubah: tetap.filter(([kunci, k]) => !samaIsi(k, sebelum.get(kunci))).length,
    dihapus: sebelum.size - tetap.length,
  };
}
