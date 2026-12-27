export const IZIN_KOMPOSISI = {
  obat: "master.katalog",
  laboratorium: "master.katalog",
  radiologi: "master.katalog",
  dokter: "master.dokter",
  ruangan: "master.ruangan",
  tempatTidur: "master.ruangan",
} as const satisfies Record<string, string>;

export type JenisKomposisi = keyof typeof IZIN_KOMPOSISI;

export interface Irisan {
  kunci: string | null;
  jumlah: number;
}

export type KomposisiMaster = Partial<Record<JenisKomposisi, Irisan[]>>;

export interface RingkasanIrisan {
  utama: Irisan[];
  lainnya: { jenis: number; jumlah: number } | null;
  total: number;
}

export const jumlahIrisan = (irisan: readonly Irisan[]): number => irisan.reduce((total, { jumlah }) => total + jumlah, 0);

export function ringkasIrisan(irisan: readonly Irisan[], maks: number): RingkasanIrisan {
  const urut = [...irisan].sort((a, b) => b.jumlah - a.jumlah);
  const total = jumlahIrisan(urut);
  if (urut.length <= maks) return { utama: urut, lainnya: null, total };
  const sisa = urut.slice(maks - 1);
  return { utama: urut.slice(0, maks - 1), lainnya: { jenis: sisa.length, jumlah: jumlahIrisan(sisa) }, total };
}
