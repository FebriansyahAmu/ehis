import { z } from "zod";
import type { BarisHasil } from "@/lib/lab/aturanHasil";
import type { LabKategoriDTO } from "@/lib/schemas/master/labTest";
import { SaveLabResultInput, type CriticalNotifDTO, type LabValueDTO } from "./labResult";

export const BATAS_POCT = { alat: 120, alasan: 300 } as const;

export const PoctInput = SaveLabResultInput.extend({
  labTestId: z.uuid("Pilih pemeriksaan"),
  waktu: z.string().trim().min(1, "Isi waktu pemeriksaan").max(40),
  alat: z.string().trim().min(1, "Isi alat yang dipakai").max(BATAS_POCT.alat),
});
export type PoctInput = z.infer<typeof PoctInput>;
export type PoctBody = z.input<typeof PoctInput>;

export const BatalPoctInput = z.object({
  alasan: z.string().trim().min(1, "Isi alasannya").max(BATAS_POCT.alasan),
});
export type BatalPoctInput = z.infer<typeof BatalPoctInput>;

export const PoctParam = z.object({ id: z.uuid("Kunjungan tidak valid"), poctId: z.uuid("Hasil POCT tidak valid") });

export interface PoctTesDTO {
  id: string;
  nama: string;
  kategori: LabKategoriDTO;
  baris: BarisHasil<LabKategoriDTO>[];
}

export interface PoctDTO {
  id: string;
  labTestId: string | null;
  nama: string;
  waktu: string;
  alat: string;
  petugas: string;
  catatan: string | null;
  nilai: LabValueDTO[];
  laporanKritis: CriticalNotifDTO[];
  milikSaya: boolean;
  dibatalkan: { pada: string; oleh: string; alasan: string } | null;
}

export interface PoctOrderDTO {
  kunjunganId: string;
  hasil: PoctDTO[];
}

export interface PoctKunjunganDTO {
  tes: PoctTesDTO[];
  hasil: PoctDTO[];
}
