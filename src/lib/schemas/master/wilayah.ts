import { z } from "zod";
import { BATAS_CARI_WILAYAH } from "@/lib/master/wilayah/cari";
import { POLA_KODE_WILAYAH, tingkatKode, TINGKAT_TERDALAM, type Tingkat } from "@/lib/master/wilayah/kode";

const Kode = z.string().trim().regex(POLA_KODE_WILAYAH, "Kode wilayah tidak valid");
const KodeInduk = Kode.refine((kode) => tingkatKode(kode) < TINGKAT_TERDALAM, "Desa dan kelurahan tidak punya wilayah di bawahnya");
const NomorTingkat = z.coerce.number().int().min(1).max(TINGKAT_TERDALAM);

export const WilayahQuery = z.object({
  level: NomorTingkat.optional(),
  parentKode: Kode.optional(),
  ancestorsOf: Kode.optional(),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
});
export type WilayahQuery = z.infer<typeof WilayahQuery>;

export const IsiWilayahQuery = z.object({ induk: KodeInduk.optional() });
export type IsiWilayahQuery = z.infer<typeof IsiWilayahQuery>;

export const CariWilayahQuery = z.object({
  q: z.string().trim().min(BATAS_CARI_WILAYAH.min, "Ketik paling sedikit 2 huruf").max(BATAS_CARI_WILAYAH.maks),
  tingkat: NomorTingkat.optional(),
  di: KodeInduk.optional(),
});
export type CariWilayahQuery = z.infer<typeof CariWilayahQuery>;

export interface WilayahDTO {
  kode: string;
  nama: string;
  level: number;
  parentKode: string | null;
  kodeFlat: string;
}

export type JumlahTingkat = Partial<Record<Tingkat, number>>;

export interface WilayahAnakDTO extends WilayahDTO {
  jumlahAnak: number;
}

export interface IsiWilayahDTO {
  anak: WilayahAnakDTO[];
  jumlah: JumlahTingkat;
}

export interface WilayahCariDTO extends WilayahDTO {
  jalur: string[];
}

export interface HasilCariWilayahDTO {
  hasil: WilayahCariDTO[];
  jumlah: JumlahTingkat;
}
