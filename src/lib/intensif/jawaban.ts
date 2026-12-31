import { ruangIntensif, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { Arah } from "./kriteria/kriteria";
import { KEPUTUSAN, kriteriaTerpenuhi, periksaKeputusan, type HitunganButir, type Prioritas } from "./kriteria/penilaian";

export const JAWABAN = ["Terima", "Tunda", "Tolak"] as const;
export type Jawaban = (typeof JAWABAN)[number];

export const HASIL_JAWABAN: Record<Jawaban, string> = { Terima: "Diterima", Tunda: "Ditunda", Tolak: "Ditolak" };

export interface KeputusanTersimpan {
  arah: Arah;
  jawaban: Jawaban | null;
  darurat: boolean;
  memenuhi: boolean | null;
  prioritas: Prioritas | null;
}

export function tulisKeputusan({ arah, jawaban, darurat, memenuhi, prioritas }: KeputusanTersimpan): string {
  const hasil = jawaban ? HASIL_JAWABAN[jawaban] : KEPUTUSAN[arah][memenuhi ? "ya" : "tidak"];
  if (darurat) return `${hasil} sebagai darurat`;
  return prioritas ? `${hasil}, prioritas ${prioritas}` : hasil;
}

export interface IsiJawaban {
  jawaban: Jawaban | null;
  prioritas: Prioritas | null;
  alasan: string;
}

export const perluJawaban = (dariKelas: string | null, keKelas: string | null): keKelas is JenisIntensif =>
  ruangIntensif(keKelas) && keKelas !== dariKelas;

export const perluAlasanJawaban = (jawaban: Jawaban | null, dinilai: HitunganButir | null): boolean =>
  jawaban === "Terima" ? dinilai !== null && !kriteriaTerpenuhi("Masuk", dinilai) : jawaban !== null;

export function periksaJawaban(
  { jawaban, prioritas, alasan }: IsiJawaban, dinilai: HitunganButir | null,
): Partial<Record<"jawaban" | "prioritas" | "alasan", string>> {
  if (!jawaban) return { jawaban: "Pilih jawabannya" };
  if (jawaban !== "Terima") return alasan.trim() ? {} : { alasan: "Tulis alasannya supaya petugas pengirim tahu langkah berikutnya" };
  if (!dinilai) return {};
  const galat = periksaKeputusan("Masuk", dinilai, { memenuhi: true, prioritas, alasan });
  return { ...(galat.prioritas && { prioritas: galat.prioritas }), ...(galat.alasan && { alasan: galat.alasan }) };
}
