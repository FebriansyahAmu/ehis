export const rupiah = (nominal: number): string => `Rp${nominal.toLocaleString("id-ID")}`;

interface PerubahanUang {
  kunjunganBatal: boolean;
  diterima: number;
  perubahan: number;
}

export function galatPerubahanUang({ kunjunganBatal, diterima, perubahan }: PerubahanUang): string | null {
  if (kunjunganBatal && perubahan > 0) {
    return "Kunjungan ini sudah dibatalkan, jadi hanya pengembalian uang yang bisa dicatat";
  }
  if (perubahan < 0 && diterima + perubahan < 0) {
    return `Jumlahnya melebihi uang pasien yang masih dipegang, ${rupiah(diterima)}`;
  }
  return null;
}
