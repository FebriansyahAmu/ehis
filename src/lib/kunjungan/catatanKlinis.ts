export const KATEGORI_CATATAN = [
  "diagnosa",
  "cppt",
  "observasi",
  "asesmen",
  "pemeriksaan",
  "penilaian",
  "keperawatan",
  "gizi",
  "tindakan",
  "konsultasi",
  "resep",
  "bmhp",
  "lab",
  "rad",
  "kepulangan",
  "surat",
] as const;

export type KategoriCatatan = (typeof KATEGORI_CATATAN)[number];
export type JumlahCatatan = Record<KategoriCatatan, number>;

export function jumlahkanCatatan(baris: readonly { kategori: KategoriCatatan; jumlah: number }[]): JumlahCatatan {
  const hasil = Object.fromEntries(KATEGORI_CATATAN.map((kategori) => [kategori, 0])) as JumlahCatatan;
  for (const { kategori, jumlah } of baris) hasil[kategori] += jumlah;
  return hasil;
}

export const totalCatatan = (jumlah: JumlahCatatan): number =>
  KATEGORI_CATATAN.reduce((total, kategori) => total + jumlah[kategori], 0);
