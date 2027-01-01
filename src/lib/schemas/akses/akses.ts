import { z } from "zod";
import { MODE_AKSES, SEBAB_DARURAT, type ModeAkses, type SebabDarurat } from "@/lib/akses/darurat";
import type { KeadaanAkses } from "@/lib/akses/hakAkses";
import type { AreaRawat } from "@/lib/kunjungan/areaRawat";

export const BukaDaruratInput = z
  .object({
    kunjunganId: z.uuid("Cari lalu pilih pasiennya"),
    sebab: z.enum(SEBAB_DARURAT, "Pilih alasannya"),
    keterangan: z.string().trim().max(300, "Paling banyak 300 huruf").default(""),
  })
  .refine(({ sebab, keterangan }) => sebab !== "lainnya" || keterangan.length >= 5, { path: ["keterangan"], message: "Tuliskan alasannya, paling sedikit 5 huruf" });
export type BukaDaruratInput = z.infer<typeof BukaDaruratInput>;

export const CariDaruratQuery = z.object({ noRm: z.string().trim().min(3, "Tulis No. RM lengkap").max(32) });
export type CariDaruratQuery = z.infer<typeof CariDaruratQuery>;

export const DaftarDaruratQuery = z.object({ hari: z.coerce.number().int().min(1).max(365).default(30) });
export type DaftarDaruratQuery = z.infer<typeof DaftarDaruratQuery>;

export const AturPenegakanInput = z.object({
  mode: z.enum(MODE_AKSES),
  alasan: z.string().trim().min(5, "Tuliskan alasannya, paling sedikit 5 huruf").max(300, "Paling banyak 300 huruf"),
});
export type AturPenegakanInput = z.infer<typeof AturPenegakanInput>;

export interface CatatanSusulanDTO {
  nama: string;
  bagian: string[];
  pada: string;
}

export interface AksesPasienDTO {
  kunjunganId: string;
  area: AreaRawat;
  keadaan: KeadaanAkses;
  sampai: string | null;
  bisaDarurat: boolean;
  susulan: CatatanSusulanDTO[];
}

export interface PasienDaruratDTO {
  kunjunganId: string;
  nama: string;
  noRm: string;
  area: AreaRawat;
  ruangan: string | null;
  bisaDibuka: boolean;
}

export interface AksesDibukaDTO {
  kunjunganId: string;
  area: AreaRawat;
  sampai: string | null;
}

export interface AksesDaruratDTO {
  id: string;
  petugas: string;
  pasien: { nama: string | null; noRm: string | null };
  area: AreaRawat;
  sebab: SebabDarurat;
  keterangan: string | null;
  mulai: string;
  berakhir: string;
  bagian: string[];
}

export interface PenegakanDTO {
  mode: ModeAkses;
  alasan: string | null;
  oleh: string | null;
  sejak: string | null;
}
