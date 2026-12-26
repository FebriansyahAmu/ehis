import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { KategoriMasalah } from "@/lib/farmasi/klinis/katalog";

export interface IsianMasalah {
  obat: string[];
  kategori: KategoriMasalah | null;
  uraian: string;
  rekomendasi: string;
  dokter: { pegawaiId: string; nama: string } | null;
}

export const MASALAH_KOSONG: IsianMasalah = { obat: [], kategori: null, uraian: "", rekomendasi: "", dokter: null };

export const DRAF_MASALAH = jenisDraf<IsianBerdasar<IsianMasalah>>("farmasi-masalah", "Masalah terkait obat");

export const susunMasalah = ({ obat, kategori, uraian, rekomendasi, dokter }: IsianMasalah) => ({
  jenis: "Masalah",
  obat: obat.map((resepItemId) => ({ resepItemId })),
  kategori,
  uraian,
  rekomendasi,
  dokterId: dokter?.pegawaiId ?? "",
});
