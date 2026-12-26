export interface PemakaianTroli {
  jumlah: number;
  dipakai: number;
  diganti: number;
  kembali: number;
}

export interface SelisihTempat {
  dipakai: number;
  diganti: number;
}

export const belumDiganti = ({ dipakai, diganti }: SelisihTempat): number => Math.max(dipakai - diganti, 0);

export const isiBerlebih = ({ dipakai, diganti }: SelisihTempat): number => Math.max(diganti - dipakai, 0);

export const bisaDialihkan = (tempat: SelisihTempat, dariPasien: number): number => Math.max(isiBerlebih(tempat) - dariPasien, 0);

export const sudahTerganti = ({ dipakai, diganti }: SelisihTempat): number => Math.min(dipakai, diganti);

export const keluarSaatSerah = (troli: PemakaianTroli): number => Math.max(troli.jumlah - sudahTerganti(troli), 0);

export const keTroliSaatSerah = (troli: PemakaianTroli): number => Math.min(belumDiganti(troli), keluarSaatSerah(troli));

export const milikPasien = ({ jumlah, diganti, kembali }: PemakaianTroli, diserahkan: boolean): number =>
  diserahkan ? Math.max(jumlah - diganti - kembali, 0) : 0;

export function penggantianBerikut(tempat: SelisihTempat, sisaPasien: number): { jumlah: number; dariObatPasien: boolean } {
  const perlu = belumDiganti(tempat);
  return sisaPasien > 0 ? { jumlah: Math.min(perlu, sisaPasien), dariObatPasien: true } : { jumlah: perlu, dariObatPasien: false };
}

export function penarikanBerikut(tempat: SelisihTempat, dariPasien: number): { jumlah: number; kePasien: boolean } {
  const lebih = isiBerlebih(tempat);
  return dariPasien > 0 ? { jumlah: Math.min(lebih, dariPasien), kePasien: true } : { jumlah: lebih, kePasien: false };
}

export function bagiKeTroli<T extends SelisihTempat>(tempat: readonly T[], maks: number): { tempat: T; jumlah: number }[] {
  let sisa = maks;
  return tempat.flatMap((t) => {
    const jumlah = Math.min(belumDiganti(t), sisa);
    sisa -= jumlah;
    return jumlah > 0 ? [{ tempat: t, jumlah }] : [];
  });
}
