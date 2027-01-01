const MENIT_MS = 60_000;
const JAM_MS = 60 * MENIT_MS;

const SATU_KALI_UKUR_MS = 30 * MENIT_MS;
const JARAK_TERJAUH_JAM = 12;
export const URINE_KURANG = 0.5;
export const JAM_URINE_KURANG = 6;

export interface CatatanUrine {
  pada: number;
  volume: number;
}

export interface LajuUrine {
  pada: number;
  jam: number;
  perKgJam: number;
  kurangJam: number;
}

function satukan(catatan: readonly CatatanUrine[]): CatatanUrine[] {
  return catatan.toSorted((a, b) => a.pada - b.pada).reduce<CatatanUrine[]>((potongan, { pada, volume }) => {
    const terakhir = potongan.at(-1);
    if (!terakhir || pada - terakhir.pada >= SATU_KALI_UKUR_MS) return [...potongan, { pada, volume }];
    return [...potongan.slice(0, -1), { ...terakhir, volume: terakhir.volume + volume }];
  }, []);
}

export function lajuUrine(catatan: readonly CatatanUrine[], berat: number | null): LajuUrine[] {
  if (!berat) return [];
  const potongan = satukan(catatan);
  let kurangJam = 0;
  return potongan.slice(1).flatMap(({ pada, volume }, i) => {
    const jam = (pada - potongan[i].pada) / JAM_MS;
    const perKgJam = volume / berat / jam;
    const terlaluJauh = jam > JARAK_TERJAUH_JAM;
    kurangJam = terlaluJauh || perKgJam >= URINE_KURANG ? 0 : kurangJam + jam;
    return terlaluJauh ? [] : [{ pada, jam, perKgJam, kurangJam }];
  });
}

export const urineKurang = ({ kurangJam }: LajuUrine): boolean => Math.round(kurangJam) >= JAM_URINE_KURANG;
