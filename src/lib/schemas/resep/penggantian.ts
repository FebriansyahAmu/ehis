import { z } from "zod";
import { BuktiPetugas } from "@/lib/schemas/petugas/petugasPilihan";
import { BatchObat, type BatchObatDTO } from "./resep";

export const PenggantianParams = z.object({ itemId: z.string().uuid() });

const Jumlah = z.number({ message: "Isi jumlahnya" }).int("Isi jumlah dalam angka bulat").min(1, "Isi jumlahnya").max(9999);

const PerbaikanTroli = z.object({
  tempatId: z.string().uuid().nullable().default(null),
  jumlah: Jumlah,
  batch: z.array(BatchObat).max(20).default([]),
  buktiPendamping: BuktiPetugas.optional(),
});

export const PenggantianInput = PerbaikanTroli;
export type PenggantianInput = z.infer<typeof PenggantianInput>;
export type PenggantianBody = z.input<typeof PenggantianInput>;

export const PenarikanInput = PerbaikanTroli.extend({ untukItemId: z.string().uuid().optional() });
export type PenarikanInput = z.infer<typeof PenarikanInput>;
export type PenarikanBody = z.input<typeof PenarikanInput>;

type SaranBatch = Omit<BatchObatDTO, "itemId">;

interface BarisTroliDTO {
  resepItemId: string;
  tempatId: string | null;
  tempat: string | null;
  namaObat: string;
  satuan: string;
  narkotika: boolean;
  noRM: string;
  namaPasien: string;
  ruangan: string | null;
  depo: string;
  jumlah: number;
  saranBatch: SaranBatch[];
  batchStok: Omit<SaranBatch, "jumlah">[];
}

export interface TroliPerluDigantiDTO extends BarisTroliDTO {
  dariObatPasien: boolean;
  stok: number | null;
}

export interface PemakaiLainDTO {
  resepItemId: string;
  noRM: string;
  namaPasien: string;
  jumlah: number;
}

export interface TroliBerlebihDTO extends BarisTroliDTO {
  kePasien: boolean;
  pemakaiLain: PemakaiLainDTO[];
}

export interface IsiTroliDTO {
  perluDiganti: TroliPerluDigantiDTO[];
  berlebih: TroliBerlebihDTO[];
}
