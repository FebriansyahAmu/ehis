import { z } from "zod";
import { BuktiPetugas } from "@/lib/schemas/petugas/petugasPilihan";
import { BatchObat, type BatchObatDTO } from "./resep";

export const PenggantianParams = z.object({ itemId: z.string().uuid() });

export const PenggantianInput = z.object({
  jumlah: z.number({ message: "Isi jumlahnya" }).int("Isi jumlah dalam angka bulat").min(1, "Isi jumlahnya").max(9999),
  batch: z.array(BatchObat).max(20).default([]),
  buktiPendamping: BuktiPetugas.optional(),
});
export type PenggantianInput = z.infer<typeof PenggantianInput>;
export type PenggantianBody = z.input<typeof PenggantianInput>;

export interface TroliPerluDigantiDTO {
  resepItemId: string;
  resepId: string;
  namaObat: string;
  satuan: string;
  narkotika: boolean;
  noRM: string;
  namaPasien: string;
  ruangan: string | null;
  depo: string;
  jumlah: number;
  dariObatPasien: boolean;
  stok: number | null;
  saranBatch: Omit<BatchObatDTO, "itemId">[];
}
