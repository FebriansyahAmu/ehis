const MENIT_SEHARI = 1440;

export const lewatDurasi = (umurMenit: number, durasiHari: number): boolean => durasiHari > 0 && umurMenit >= durasiHari * MENIT_SEHARI;

export const hariKe = (umurMenit: number): number => Math.max(Math.floor(umurMenit / MENIT_SEHARI), 0) + 1;

export function kodeGanda(daftar: readonly { kodeObat: string }[]): Set<string> {
  const pernah = new Set<string>();
  const ganda = new Set<string>();
  for (const { kodeObat } of daftar) {
    if (!kodeObat) continue;
    if (pernah.has(kodeObat)) ganda.add(kodeObat);
    pernah.add(kodeObat);
  }
  return ganda;
}
