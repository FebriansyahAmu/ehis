import { tulisBatas, usulkan, type DataPasien, type Usulan } from "./batas";
import type { Arah, KelompokKriteria, Kriteria } from "./kriteria";

export const TINGKAT_PRIORITAS = [1, 2, 3] as const;
export type Prioritas = (typeof TINGKAT_PRIORITAS)[number];

export const PRIORITAS: Record<Prioritas, { label: string; arti: string }> = {
  1: { label: "Terapi intensif", arti: "Tidak stabil dan memerlukan bantuan organ atau obat yang dititrasi" },
  2: { label: "Pemantauan intensif", arti: "Berisiko memburuk dan mungkin segera memerlukan terapi intensif" },
  3: { label: "Terapi terbatas", arti: "Sakit kritis dengan kemungkinan sembuh kecil, hanya kegawatan akutnya yang diatasi" },
};

export const KEPUTUSAN: Record<Arah, { ya: string; tidak: string }> = {
  Masuk: { ya: "Memerlukan ruangan ini", tidak: "Tidak memerlukan ruangan ini" },
  Keluar: { ya: "Siap keluar", tidak: "Belum siap keluar" },
};

export interface HitunganButir {
  jumlah: number;
  terpenuhi: number;
}

export const kriteriaTerpenuhi = (arah: Arah, { jumlah, terpenuhi }: HitunganButir): boolean =>
  arah === "Masuk" ? terpenuhi > 0 : jumlah > 0 && terpenuhi === jumlah;

export const perluAlasan = (arah: Arah, hitungan: HitunganButir, memenuhi: boolean): boolean => kriteriaTerpenuhi(arah, hitungan) !== memenuhi;

export const perluPrioritas = (arah: Arah, memenuhi: boolean | null): boolean => arah === "Masuk" && memenuhi === true;

export interface Keputusan {
  memenuhi: boolean | null;
  prioritas: Prioritas | null;
  alasan: string;
}

export function periksaKeputusan(arah: Arah, hitungan: HitunganButir, { memenuhi, prioritas, alasan }: Keputusan): Partial<Record<keyof Keputusan, string>> {
  if (memenuhi === null) return { memenuhi: "Pilih keputusannya" };
  return {
    ...(perluPrioritas(arah, memenuhi) && !prioritas && { prioritas: "Pilih prioritasnya" }),
    ...(perluAlasan(arah, hitungan, memenuhi) && !alasan.trim() && { alasan: "Keputusannya berbeda dari kriteria. Tulis alasannya." }),
  };
}

export interface Butir {
  id: string;
  kelompok: KelompokKriteria;
  teks: string;
  batas: string | null;
  data: { teks: string; waktu: string | null; asal: string } | null;
  usulan: Usulan | null;
}

export function susunButir({ id, kelompok, teks, batas }: Kriteria, data: DataPasien, kini: Date): Butir {
  const ukuran = batas && data[batas.parameter];
  return {
    id,
    kelompok,
    teks,
    batas: batas && tulisBatas(batas),
    data: ukuran ? { teks: ukuran.teks, waktu: ukuran.waktu, asal: ukuran.asal } : null,
    usulan: batas && usulkan(batas, data, kini),
  };
}
