export interface BatchStok {
  id: string;
  batchNo: string;
  kedaluwarsa: string | null;
  jumlah: number;
}

export interface BatchTertulis {
  batchNo: string;
  kedaluwarsa: string | null;
  jumlah: number;
}

export interface BagianBatch {
  batchId: string | null;
  batchNo: string;
  kedaluwarsa: string | null;
  jumlah: number;
}

const BATCH_SISTEM = /^(adj-|opn-|ed-|umum$)/i;

export const batchKemasan = ({ batchNo, kedaluwarsa }: Pick<BatchStok, "batchNo" | "kedaluwarsa">): boolean =>
  !!kedaluwarsa && !BATCH_SISTEM.test(batchNo);

export const lewatKedaluwarsa = (kedaluwarsa: string | null, hariIni: string): boolean => !!kedaluwarsa && kedaluwarsa < hariIni;

const kunci = (batchNo: string): string => batchNo.trim().toUpperCase();

export function bagiFefo(stok: readonly BatchStok[], jumlah: number, hariIni: string): { bagian: BagianBatch[]; kurang: number } {
  const bagian: BagianBatch[] = [];
  let kurang = jumlah;
  for (const { id, batchNo, kedaluwarsa, jumlah: ada } of stok) {
    const ambil = lewatKedaluwarsa(kedaluwarsa, hariIni) ? 0 : Math.min(kurang, ada);
    if (ambil <= 0) continue;
    bagian.push({ batchId: id, batchNo, kedaluwarsa, jumlah: ambil });
    kurang -= ambil;
  }
  return { bagian, kurang };
}

export function pasangBatch(
  stok: readonly BatchStok[], tertulis: readonly BatchTertulis[], hariIni: string,
): { tercatat: BagianBatch[]; keluar: BagianBatch[] } {
  const sisa = new Map(stok.map((b) => [b.id, b.jumlah]));
  const tercatat: BagianBatch[] = [];
  const keluar: BagianBatch[] = [];
  let tanpaBatch = 0;
  for (const baris of tertulis) {
    const cocok = stok.find((b) => kunci(b.batchNo) === kunci(baris.batchNo));
    const ambil = Math.min(cocok ? sisa.get(cocok.id) ?? 0 : 0, baris.jumlah);
    tercatat.push({ ...baris, batchId: cocok?.id ?? null, batchNo: baris.batchNo.trim() });
    tanpaBatch += baris.jumlah - ambil;
    if (!cocok || ambil === 0) continue;
    sisa.set(cocok.id, (sisa.get(cocok.id) ?? 0) - ambil);
    keluar.push({ batchId: cocok.id, batchNo: cocok.batchNo, kedaluwarsa: cocok.kedaluwarsa, jumlah: ambil });
  }
  const tersisa = stok.map((b) => ({ ...b, jumlah: sisa.get(b.id) ?? 0 }));
  return { tercatat, keluar: [...keluar, ...bagiFefo(tersisa, tanpaBatch, hariIni).bagian] };
}

export const batchStokLewat = (
  stok: readonly BatchStok[], tertulis: readonly BatchTertulis[], hariIni: string,
): BatchStok | undefined =>
  stok.find((b) => lewatKedaluwarsa(b.kedaluwarsa, hariIni) && tertulis.some((t) => kunci(t.batchNo) === kunci(b.batchNo)));

type IdentitasBatch = Pick<BatchStok, "batchNo" | "kedaluwarsa">;

export type BedaBatch = IdentitasBatch;

const bulan = (kedaluwarsa: string): string => kedaluwarsa.slice(0, 7);

const cariBatch = (stok: readonly IdentitasBatch[], batchNo: string): IdentitasBatch[] => stok.filter((b) => kunci(b.batchNo) === kunci(batchNo));

export function bedaTanggal(stok: readonly IdentitasBatch[], { batchNo, kedaluwarsa }: IdentitasBatch): BedaBatch | null {
  const tercatat = cariBatch(stok, batchNo).filter((b) => b.kedaluwarsa);
  if (!kedaluwarsa || tercatat.some((b) => b.kedaluwarsa && bulan(b.kedaluwarsa) === bulan(kedaluwarsa))) return null;
  return tercatat[0] ?? null;
}

export function bedaBatch(stok: readonly IdentitasBatch[], tertulis: IdentitasBatch): BedaBatch | null {
  const batchNo = tertulis.batchNo.trim();
  if (!batchNo || !tertulis.kedaluwarsa || !stok.some(batchKemasan)) return null;
  return cariBatch(stok, batchNo).length > 0 ? bedaTanggal(stok, tertulis) : { batchNo, kedaluwarsa: null };
}

export function galatBatch(tertulis: readonly BatchTertulis[], jumlah: number, hariIni: string | null): string | null {
  if (tertulis.some((b) => !b.batchNo.trim() || !b.kedaluwarsa)) return "Isi nomor batch dan tanggal kedaluwarsanya";
  if (hariIni && tertulis.some((b) => lewatKedaluwarsa(b.kedaluwarsa, hariIni))) return "Batch ini sudah kedaluwarsa, jangan diserahkan";
  if (new Set(tertulis.map((b) => kunci(b.batchNo))).size < tertulis.length) return "Batch yang sama cukup ditulis sekali";
  const total = tertulis.reduce((n, b) => n + b.jumlah, 0);
  return total === jumlah ? null : `Jumlah per batch harus ${jumlah}, sekarang ${total}`;
}
