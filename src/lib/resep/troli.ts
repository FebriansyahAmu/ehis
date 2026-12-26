export interface PemakaianTroli {
  jumlah: number;
  dipakai: number;
  diganti: number;
  kembali: number;
}

export const belumDiganti = ({ dipakai, diganti }: PemakaianTroli): number => Math.max(dipakai - diganti, 0);

export const sudahTerganti = ({ dipakai, diganti }: PemakaianTroli): number => Math.min(dipakai, diganti);

export const keluarSaatSerah = (troli: PemakaianTroli): number => Math.max(troli.jumlah - sudahTerganti(troli), 0);

export const keTroliSaatSerah = (troli: PemakaianTroli): number => Math.min(belumDiganti(troli), keluarSaatSerah(troli));

export function penggantianBerikut(troli: PemakaianTroli, diserahkan: boolean): { jumlah: number; dariObatPasien: boolean } {
  const perlu = belumDiganti(troli);
  const milikPasien = diserahkan ? Math.max(troli.jumlah - troli.diganti - troli.kembali, 0) : 0;
  return milikPasien > 0 ? { jumlah: Math.min(perlu, milikPasien), dariObatPasien: true } : { jumlah: perlu, dariObatPasien: false };
}
