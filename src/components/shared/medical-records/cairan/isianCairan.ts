import { galatVolume } from "@/lib/cairan/volume";
import { uuidBaru } from "@/lib/core/uuid";
import { samaIsi, type IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { BATAS_CAIRAN, CatatCairanInput, type IOKategori, type IOTipe } from "@/lib/schemas/intakeOutput/intakeOutput";
import { KATEGORI } from "./katalogCairan";

export interface BarisIsian {
  id: string;
  tipe: IOTipe;
  kategori: IOKategori;
  jenis: string;
  volume: string;
}

export interface IsianCairan {
  waktu: string | null;
  catatan: string;
  baris: readonly BarisIsian[];
}

export const DRAF_CAIRAN = jenisDraf<IsianBerdasar<IsianCairan>>("cairan", "Catatan cairan");

const BARIS_AWAL: readonly BarisIsian[] = (["intake", "output"] as const).flatMap((tipe) =>
  KATEGORI[tipe].map(({ nilai: kategori }) => ({ id: `${tipe}-${kategori}`, tipe, kategori, jenis: "", volume: "" })));

export const cairanKosong = (): IsianCairan => ({ waktu: null, catatan: "", baris: BARIS_AWAL });

const isinya = ({ catatan, baris }: IsianCairan) => ({
  catatan: catatan.trim(),
  baris: baris.filter(({ jenis, volume }) => jenis || volume).map(({ tipe, kategori, jenis, volume }) => ({ tipe, kategori, jenis, volume })),
});

export const samaIsianCairan = (a: IsianCairan, b: IsianCairan): boolean => samaIsi(isinya(a), isinya(b));

export const rapikanVolume = (teks: string): string => teks.replace(/\D/g, "").slice(0, 5);

export const ubahBaris = (baris: readonly BarisIsian[], id: string, perubahan: Partial<Pick<BarisIsian, "jenis" | "volume">>): BarisIsian[] =>
  baris.map((satu) => (satu.id === id ? { ...satu, ...perubahan } : satu));

export const buangBaris = (baris: readonly BarisIsian[], id: string): BarisIsian[] => baris.filter((satu) => satu.id !== id);

export const bisaTambah = (baris: readonly BarisIsian[]): boolean => baris.length < BATAS_CAIRAN.baris;

export function tambahBaris(baris: readonly BarisIsian[], { tipe, kategori }: Pick<BarisIsian, "tipe" | "kategori">): BarisIsian[] {
  const sesudah = baris.findLastIndex((satu) => satu.tipe === tipe && satu.kategori === kategori) + 1;
  return baris.toSpliced(sesudah, 0, { id: uuidBaru(), tipe, kategori, jenis: "", volume: "" });
}

export const jumlahIsian = (baris: readonly BarisIsian[], tipe: IOTipe): number =>
  baris.reduce((total, satu) => (satu.tipe === tipe ? total + Number(satu.volume) : total), 0);

export function periksaCairan({ waktu, catatan, baris }: IsianCairan): { galat: GalatIsian; isi: CatatCairanInput | null } {
  const terisi = baris.filter(({ jenis, volume }) => jenis.trim() || volume);
  if (terisi.length === 0) return { galat: { [baris[0].id]: "Isi paling sedikit satu volume" }, isi: null };
  const galat = Object.fromEntries(terisi.flatMap(({ id, kategori, volume }) => {
    const pesan = volume ? galatVolume(kategori, Number(volume)) : "Isi volumenya, atau kosongkan jenisnya";
    return pesan ? [[id, pesan]] : [];
  }));
  if (Object.keys(galat).length > 0) return { galat, isi: null };
  const isi = terisi.map(({ tipe, kategori, jenis, volume }) => ({ tipe, kategori, subKategori: jenis, volume: Number(volume) }));
  return { galat, isi: CatatCairanInput.parse({ waktu: waktu ?? undefined, catatan, isi }) };
}
