const DETIK = 1000;
const MENIT = 60 * DETIK;

export interface BatasInterval {
  bawaan: number;
  tercepat: number;
}

export const KIRIM_TASK: BatasInterval = { bawaan: 30 * DETIK, tercepat: 10 * DETIK };
export const TUTUP_ANTREAN: BatasInterval = { bawaan: 15 * MENIT, tercepat: MENIT };

export function intervalMs(teks: string | undefined, { bawaan, tercepat }: BatasInterval): number {
  if (teks === undefined || teks.trim() === "") return bawaan;
  const nilai = Number(teks);
  return Number.isFinite(nilai) && nilai > 0 ? Math.max(tercepat, nilai) : 0;
}
