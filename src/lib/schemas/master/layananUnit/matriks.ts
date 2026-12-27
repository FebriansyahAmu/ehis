import { z } from "zod";
import { JENIS_BARIS, type JenisBaris } from "@/lib/master/layananUnit/berlaku";

export const MAKS_SEL = 5000;

const BarisPerubahan = z.object({
  jenis: z.enum(JENIS_BARIS),
  id: z.uuid("Layanan tidak valid"),
  ruanganIds: z.array(z.uuid("Ruangan tidak valid")).min(1).max(500),
});
export type BarisPerubahan = z.infer<typeof BarisPerubahan>;

export const jumlahSel = (baris: readonly BarisPerubahan[]): number =>
  baris.reduce((jumlah, { ruanganIds }) => jumlah + ruanganIds.length, 0);

export const PerubahanLayananInput = z
  .object({
    boleh: z.boolean(),
    baris: z.array(BarisPerubahan).min(1).max(MAKS_SEL),
  })
  .refine(({ baris }) => jumlahSel(baris) <= MAKS_SEL, {
    path: ["baris"],
    message: `Paling banyak ${MAKS_SEL} tautan sekali simpan`,
  });
export type PerubahanLayananInput = z.infer<typeof PerubahanLayananInput>;

export interface HasilPerubahanDTO {
  baris: BarisPerubahan[];
}

export interface RuanganLayananDTO {
  id: string;
  kode: string;
  nama: string;
  tipe: string;
  unitId: string;
  unitNama: string;
}

export interface BarisLayananDTO {
  id: string;
  jenis: JenisBaris;
  kode: string;
  nama: string;
  kategori: string;
  keterangan: string | null;
  ruanganIds: string[];
}

export interface MatriksLayananDTO {
  ruangan: RuanganLayananDTO[];
  baris: BarisLayananDTO[];
}
