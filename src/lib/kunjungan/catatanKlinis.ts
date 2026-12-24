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

export const LABEL_CATATAN: Record<KategoriCatatan, string> = {
  diagnosa: "Diagnosa",
  cppt: "CPPT",
  observasi: "TTV / Observasi",
  asesmen: "Asesmen",
  pemeriksaan: "Pemeriksaan",
  penilaian: "Penilaian",
  keperawatan: "Keperawatan",
  gizi: "Gizi",
  tindakan: "Tindakan",
  konsultasi: "Konsultasi",
  resep: "Resep",
  bmhp: "BMHP",
  lab: "Laboratorium",
  rad: "Radiologi",
  kepulangan: "Kepulangan",
  surat: "Surat",
};

export function jumlahkanCatatan(baris: readonly { kategori: KategoriCatatan; jumlah: number }[]): JumlahCatatan {
  const hasil = Object.fromEntries(KATEGORI_CATATAN.map((kategori) => [kategori, 0])) as JumlahCatatan;
  for (const { kategori, jumlah } of baris) hasil[kategori] += jumlah;
  return hasil;
}
