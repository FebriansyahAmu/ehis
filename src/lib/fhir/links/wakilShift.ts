export interface RuangRawat {
  mulai: Date | null;
  selesai: Date | null;
  intensif: boolean;
}

const diIntensif = (waktu: Date, ruang: readonly RuangRawat[]): boolean =>
  ruang.some(({ mulai, selesai, intensif }) => intensif && (!mulai || waktu >= mulai) && (!selesai || waktu < selesai));

export function wakilShift<T extends { waktuObservasi: Date; ditarikAt: Date | null }>(
  terlamaDulu: readonly T[],
  ruang: readonly RuangRawat[],
  { dinas, kelengkapan, wajib }: { dinas: (waktu: Date) => string; kelengkapan: (baris: T) => number; wajib: (baris: T) => boolean },
): T[] {
  const dipantau = (baris: T) => !baris.ditarikAt && diIntensif(baris.waktuObservasi, ruang);
  const wakil = new Map<string, T>();
  for (const baris of terlamaDulu.filter(dipantau)) {
    const kunci = dinas(baris.waktuObservasi);
    const terpilih = wakil.get(kunci);
    if (!terpilih || kelengkapan(baris) > kelengkapan(terpilih)) wakil.set(kunci, baris);
  }
  const dikirim = new Set(wakil.values());
  return terlamaDulu.filter((baris) => !dipantau(baris) || dikirim.has(baris) || wajib(baris));
}
