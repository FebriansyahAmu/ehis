import { batchKemasan, galatBatch } from "@/lib/inventory/bagiBatch";
import type { BatchObatDTO } from "@/lib/schemas/resep/resep";

export interface BarisBatch {
  batchNo: string;
  kedaluwarsa: string;
  jumlah: string;
}

const BARIS_KOSONG: BarisBatch = { batchNo: "", kedaluwarsa: "", jumlah: "" };

export function barisAwal(saran: readonly Omit<BatchObatDTO, "itemId">[], perlu: number): BarisBatch[] {
  if (perlu <= 0) return [];
  const terbaca = saran.filter(batchKemasan);
  const sisa = perlu - terbaca.reduce((n, b) => n + b.jumlah, 0);
  return [
    ...terbaca.map(({ batchNo, kedaluwarsa, jumlah }) => ({ batchNo, kedaluwarsa: kedaluwarsa ?? "", jumlah: String(jumlah) })),
    ...(sisa > 0 ? [{ ...BARIS_KOSONG, jumlah: String(sisa) }] : []),
  ];
}

export const barisBaru = (baris: readonly BarisBatch[], perlu: number): BarisBatch => {
  const sisa = perlu - baris.reduce((n, b) => n + Number(b.jumlah), 0);
  return { ...BARIS_KOSONG, jumlah: sisa > 0 ? String(sisa) : "" };
};

export const toBatch = (baris: readonly BarisBatch[]) =>
  baris.map(({ batchNo, kedaluwarsa, jumlah }) => ({ batchNo: batchNo.trim(), kedaluwarsa, jumlah: Number(jumlah) }));

export const galatIsianBatch = (baris: readonly BarisBatch[], perlu: number, hariIni: string | null): string | null =>
  perlu > 0 ? galatBatch(toBatch(baris), perlu, hariIni) : null;
