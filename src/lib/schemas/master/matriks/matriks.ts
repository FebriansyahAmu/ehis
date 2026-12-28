import { z } from "zod";
import { JENIS_FARMASI, JENIS_LAYANAN, type JenisBaris } from "@/lib/master/matriks/jenis";
import type { TandaBaris } from "@/lib/master/matriks/tanda";

export const MAKS_SEL = 5000;

export interface BarisPerubahan {
  jenis: JenisBaris;
  id: string;
  ruanganIds: string[];
}

export interface PerubahanMatriks {
  boleh: boolean;
  baris: BarisPerubahan[];
}

export interface HasilPerubahanDTO {
  baris: BarisPerubahan[];
}

export interface RuanganMatriksDTO {
  id: string;
  kode: string;
  nama: string;
  tipe: string;
  unitId: string;
  unitNama: string;
}

export interface BarisMatriksDTO {
  id: string;
  jenis: JenisBaris;
  kode: string;
  nama: string;
  kategori: string;
  keterangan: string | null;
  tanda: TandaBaris[];
  ruanganIds: string[];
}

export interface MatriksDTO {
  ruangan: RuanganMatriksDTO[];
  baris: BarisMatriksDTO[];
}

export const jumlahSel = (baris: readonly Pick<BarisPerubahan, "ruanganIds">[]): number =>
  baris.reduce((jumlah, { ruanganIds }) => jumlah + ruanganIds.length, 0);

const skemaPerubahan = <const J extends readonly JenisBaris[]>(jenis: J) =>
  z
    .object({
      boleh: z.boolean(),
      baris: z
        .array(
          z.object({
            jenis: z.enum(jenis),
            id: z.uuid("Baris tidak valid"),
            ruanganIds: z.array(z.uuid("Ruangan tidak valid")).min(1).max(500),
          }),
        )
        .min(1)
        .max(MAKS_SEL),
    })
    .refine(({ baris }) => jumlahSel(baris) <= MAKS_SEL, {
      path: ["baris"],
      message: `Paling banyak ${MAKS_SEL} tautan sekali simpan`,
    });

export const PerubahanLayananInput = skemaPerubahan(JENIS_LAYANAN);
export const PerubahanFarmasiInput = skemaPerubahan(JENIS_FARMASI);
