import { z } from "zod";
import type { NotaTerbitDTO } from "@/lib/schemas/billing/notaKoreksi";
import { BuktiPetugas } from "@/lib/schemas/petugas/petugasPilihan";

export const KONDISI_OBAT = ["Baik", "Rusak", "Kadaluarsa"] as const;
export type KondisiObat = (typeof KONDISI_OBAT)[number];

export const ALASAN_KEMBALI = ["Pasien Pulang", "Ganti Terapi", "Obat Berlebih", "Reaksi Obat", "Lainnya"] as const;
export type AlasanKembali = (typeof ALASAN_KEMBALI)[number];

export const PengembalianInput = z.object({
  catatan: z.string().trim().max(2000, "Catatan paling banyak 2.000 huruf").default(""),
  items: z.array(z.object({
    resepItemId: z.string().uuid("Obat tidak valid"),
    jumlah: z.number({ message: "Isi jumlahnya" }).int("Isi jumlah dalam angka bulat").min(1, "Isi jumlahnya").max(9999),
    kondisi: z.enum(KONDISI_OBAT, { message: "Pilih kondisinya" }),
    alasan: z.enum(ALASAN_KEMBALI, { message: "Pilih alasannya" }),
  })).min(1, "Pilih obat yang dikembalikan").max(100),
});
export type PengembalianInput = z.infer<typeof PengembalianInput>;

export const PeriksaPengembalianInput = z.object({
  items: z.array(z.object({
    id: z.string().uuid(),
    jumlah: z.number({ message: "Isi jumlah yang diterima" }).int("Isi jumlah dalam angka bulat").min(0).max(9999),
    kondisi: z.enum(KONDISI_OBAT),
  })).min(1).max(100),
  buktiSaksi: BuktiPetugas.optional(),
});
export type PeriksaPengembalianInput = z.infer<typeof PeriksaPengembalianInput>;

export const IdParam = z.object({ id: z.string().uuid() });
export const ItemParam = z.object({ id: z.string().uuid(), itemId: z.string().uuid() });

export interface PengembalianItemDTO {
  id: string;
  resepItemId: string | null;
  namaObat: string;
  satuan: string;
  isHAM: boolean;
  isNarPsi: boolean;
  jumlah: number;
  kondisi: string;
  alasan: string;
  diterima: { jumlah: number; kondisi: string; dikreditkan: boolean } | null;
}

export interface PengembalianDTO {
  id: string;
  menunggu: boolean;
  catatan: string;
  penyerah: string;
  penerima: string | null;
  saksi: string | null;
  diperiksa: string | null;
  items: PengembalianItemDTO[];
  createdAt: string;
}

export interface HasilPeriksaDTO extends PengembalianDTO {
  nota: NotaTerbitDTO | null;
}

export interface ObatBisaKembaliDTO {
  resepItemId: string;
  namaObat: string;
  satuan: string;
  isHAM: boolean;
  isNarPsi: boolean;
  diserahkan: string;
  jumlahDiserahkan: number;
  sudahKembali: number;
  maks: number;
}

export interface PengembalianKunjunganDTO {
  dokumen: PengembalianDTO[];
  bisaDikembalikan: ObatBisaKembaliDTO[];
}

export interface PengembalianMasukDTO extends PengembalianDTO {
  kunjunganId: string;
  noKunjungan: string;
  noRM: string;
  namaPasien: string;
  ruangan: string | null;
}
