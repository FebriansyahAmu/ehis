import { z } from "zod";
import { JENIS_ALAT, type JenisAlat, type Syarat } from "@/lib/intensif/keluar";
import { KEPUTUSAN_OBAT, type KeputusanObat } from "@/lib/intensif/keputusan";
import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import { ALASAN_HENTI } from "@/lib/resep/henti";
import type { RingkasResusitasiDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { MutasiStateDTO } from "@/lib/schemas/mutasi";
import type { IdentitasIntensifDTO } from "./papan";
import type { PenilaianIntensifDTO } from "./penilaian";

export const MAKS_CATATAN = 500;

const Catatan = z.string().trim().max(MAKS_CATATAN, `Paling banyak ${MAKS_CATATAN} huruf`);

export const PutuskanKeluarInput = z.strictObject({
  obat: z.array(z.strictObject({
    id: z.uuid(),
    keputusan: z.enum(KEPUTUSAN_OBAT),
    alasan: z.enum(ALASAN_HENTI).nullable(),
    catatan: Catatan,
  })).max(200),
  alat: z.array(z.strictObject({ jenis: z.enum(JENIS_ALAT), id: z.uuid() })).max(50),
  catatan: Catatan,
});
export type PutuskanKeluarInput = z.infer<typeof PutuskanKeluarInput>;

export interface ObatKeluarDTO {
  id: string;
  nama: string;
  aturan: string;
  isHAM: boolean;
  diresepkanAt: string;
  dilanjutkan: boolean;
}

export interface AlatKeluarDTO {
  jenis: JenisAlat;
  id: string;
  nama: string;
  sejakAt: string;
  dilanjutkan: boolean;
}

export interface KeputusanTerakhirDTO {
  pada: string;
  oleh: string;
  catatan: string | null;
}

export interface ObatDihentikanDTO {
  id: string;
  nama: string;
  keputusan: Exclude<KeputusanObat, "Lanjut">;
  alasan: string | null;
}

export interface KeluarIntensifDTO {
  tempat: { nama: string; jenis: JenisIntensif; masukAt: string } | null;
  mutasi: MutasiStateDTO;
  resusitasi: RingkasResusitasiDTO | null;
  penilaian: PenilaianIntensifDTO | null;
  obat: ObatKeluarDTO[];
  alat: AlatKeluarDTO[];
  dihentikan: ObatDihentikanDTO[];
  diputuskan: KeputusanTerakhirDTO | null;
  syarat: Syarat[];
  perluAlasanMalam: boolean;
  bisaMemutuskan: boolean;
}

export interface PindahanDTO extends IdentitasIntensifDTO {
  mutasiId: string;
  dari: string;
  ke: string;
  bedKode: string | null;
  sejakAt: string;
  alasan: string;
  lembarTerisi: boolean;
}
