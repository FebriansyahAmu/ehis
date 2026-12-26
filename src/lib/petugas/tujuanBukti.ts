interface DosisDituju {
  kunjunganId: string;
  resepItemId: string;
  tanggal: string;
  shift: string;
  jadwal: string;
}

export const tujuanDosis = ({ kunjunganId, resepItemId, tanggal, shift, jadwal }: DosisDituju): string =>
  ["mar", kunjunganId, resepItemId, tanggal, shift, jadwal].join("|");

export const tujuanSerah = (resepId: string): string => `serah|${resepId}`;

export const tujuanTerima = (resepId: string): string => `terima|${resepId}`;

export const tujuanGanti = (resepItemId: string): string => `ganti|${resepItemId}`;

export const tujuanKembali = (pengembalianId: string): string => `kembali|${pengembalianId}`;
