import { z } from "zod";

export const MAKS_ISI = 3000;
export const MAKS_PESERTA = 500;
export const MAKS_ALASAN = 300;

const teks = (maks: number) => z.string().trim().max(maks, `Paling banyak ${maks} huruf`);
const Waktu = z.string().trim().max(40);

export const PertemuanParam = z.object({ id: z.uuid(), itemId: z.uuid() });

export const PertemuanInput = z.strictObject({
  waktu: Waktu.min(1, "Isi waktu pertemuannya"),
  peserta: teks(MAKS_PESERTA).min(1, "Tulis siapa saja yang hadir"),
  informasi: teks(MAKS_ISI).min(1, "Tulis yang disampaikan ke keluarga"),
  pertanyaan: teks(MAKS_ISI),
  keputusan: teks(MAKS_ISI),
  berikutnya: Waktu,
});
export type PertemuanInput = z.infer<typeof PertemuanInput>;

export const HapusPertemuanInput = z.strictObject({ alasan: teks(MAKS_ALASAN).min(1, "Tulis alasannya") });
export type HapusPertemuanInput = z.infer<typeof HapusPertemuanInput>;

export interface PertemuanDTO {
  id: string;
  waktu: string;
  peserta: string;
  informasi: string;
  pertanyaan: string | null;
  keputusan: string | null;
  berikutnyaAt: string | null;
  oleh: string;
  bisaDihapus: boolean;
}
