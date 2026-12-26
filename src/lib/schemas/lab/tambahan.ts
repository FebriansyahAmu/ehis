import { z } from "zod";
import type { PutusanTambahan } from "@/lib/lab/tambahan";
import type { DokterKunjunganDTO } from "@/lib/schemas/dokterKunjungan/dokterKunjungan";
import type { LabOrderDTO } from "./labOrder";

export const CARA_MINTA = ["Telepon", "Langsung", "Tertulis"] as const;
export type CaraMinta = (typeof CARA_MINTA)[number];

export const MAKS_ALASAN_TAMBAHAN = 500;

export const TambahanLabInput = z.object({
  tes: z.array(z.uuid()).min(1, "Pilih minimal satu pemeriksaan").max(30),
  dokterId: z.uuid("Pilih dokter yang meminta"),
  cara: z.enum(CARA_MINTA, "Pilih cara permintaannya"),
  alasan: z.string().trim().max(MAKS_ALASAN_TAMBAHAN).optional().transform((v) => v || undefined),
});
export type TambahanLabInput = z.infer<typeof TambahanLabInput>;
export type TambahanLabBody = z.input<typeof TambahanLabInput>;

export interface TesTambahanDTO {
  id: string;
  nama: string;
  kategori: string;
  waktuTunggu: string | null;
  harga: number | null;
  putusan: PutusanTambahan;
}

export interface TambahanLabDTO {
  kunjunganId: string;
  sampelAt: string;
  halangan: string | null;
  tes: TesTambahanDTO[];
  dokter: DokterKunjunganDTO[];
  dibuat: LabOrderDTO[];
}
