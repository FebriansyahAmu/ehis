export const rupiah = (nominal: number): string => `Rp${nominal.toLocaleString("id-ID")}`;

interface PerubahanUang {
  kunjunganBatal: boolean;
  diterima: number;
  perubahan: number;
  tagihan?: number;
}

export function galatPerubahanUang({ kunjunganBatal, diterima, perubahan, tagihan }: PerubahanUang): string | null {
  if (kunjunganBatal && perubahan > 0) {
    return "Kunjungan ini sudah dibatalkan, jadi hanya pengembalian uang yang bisa dicatat";
  }
  if (perubahan < 0 && diterima + perubahan < 0) {
    return `Jumlahnya melebihi uang pasien yang masih dipegang, ${rupiah(diterima)}`;
  }
  if (tagihan !== undefined && diterima + perubahan > tagihan) {
    const sisa = tagihan - diterima;
    return sisa > 0 ? `Jumlahnya melebihi sisa tagihan, ${rupiah(sisa)}` : "Tagihan ini sudah lunas";
  }
  return null;
}
