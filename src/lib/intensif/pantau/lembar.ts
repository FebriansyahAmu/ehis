import { tambahHari } from "@/lib/sep/pulangSep";
import type { AturanShift } from "@/lib/shift/jamShift";

const JAM_MS = 3_600_000;

export const rentangLembar = ({ Pagi }: AturanShift, tanggal: string): { mulai: string; akhir: string } => ({
  mulai: `${tanggal}T${Pagi}`,
  akhir: `${tambahHari(tanggal, 1)}T${Pagi}`,
});

export interface JamLembar<T> {
  mulaiAt: string;
  baris: T[];
}

export interface KolomLembar<T> {
  kunci: string;
  baris: T | null;
  awalJam: boolean;
  sebelumMasuk: boolean;
}

export function susunJam<T extends { waktuObservasi: string }>(
  baris: readonly T[], { mulaiAt, akhirAt }: { mulaiAt: string; akhirAt: string },
): JamLembar<T>[] {
  const mulai = Date.parse(mulaiAt);
  const jam = Array.from({ length: Math.round((Date.parse(akhirAt) - mulai) / JAM_MS) }, (_, i): JamLembar<T> => ({
    mulaiAt: new Date(mulai + i * JAM_MS).toISOString(),
    baris: [],
  }));
  for (const satu of baris.toSorted((a, b) => a.waktuObservasi.localeCompare(b.waktuObservasi))) {
    jam[Math.floor((Date.parse(satu.waktuObservasi) - mulai) / JAM_MS)]?.baris.push(satu);
  }
  return jam;
}

const akhirJam = (mulaiAt: string): string => new Date(Date.parse(mulaiAt) + JAM_MS).toISOString();

export const kolomLembar = <T extends { id: string; waktuObservasi: string }>(
  jam: readonly JamLembar<T>[], masukAt: string | null,
): KolomLembar<T>[] =>
  jam.flatMap(({ mulaiAt, baris }): KolomLembar<T>[] =>
    baris.length === 0
      ? [{ kunci: mulaiAt, baris: null, awalJam: true, sebelumMasuk: masukAt !== null && akhirJam(mulaiAt) <= masukAt }]
      : baris.map((satu, urutan) => ({
        kunci: satu.id, baris: satu, awalJam: urutan === 0, sebelumMasuk: masukAt !== null && satu.waktuObservasi < masukAt,
      })));
