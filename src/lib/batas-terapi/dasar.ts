export const DASAR = ["KeinginanPasien", "WasiatPasien", "PermintaanKeluarga", "PertimbanganMedis"] as const;
export type Dasar = (typeof DASAR)[number];

export const ARTI_DASAR: Record<Dasar, { label: string; ket: string }> = {
  KeinginanPasien: { label: "Keinginan pasien", ket: "Pasien sadar dan mampu memutuskan sendiri" },
  WasiatPasien: { label: "Pesan pasien sebelumnya", ket: "Pasien tidak mampu lagi memutuskan, tetapi pernah berpesan atau menunjuk wakilnya" },
  PermintaanKeluarga: { label: "Permintaan keluarga", ket: "Keluarga yakin pasien akan memilih ini bila mampu memutuskan" },
  PertimbanganMedis: { label: "Pertimbangan medis", ket: "Penyakitnya terminal dan tindakannya tidak lagi bermanfaat" },
};

export const diputuskanPasien = (dasar: Dasar | null): boolean => dasar === "KeinginanPasien";

export const INFORMASI = {
  Kondisi: "Kondisi pasien dan harapan kesembuhannya",
  Akibat: "Akibat dari keputusan ini",
  Pilihan: "Pilihan perawatan lain yang tersedia",
  BisaDiubah: "Keputusan ini bisa diubah kapan saja",
} as const;
export type KodeInformasi = keyof typeof INFORMASI;
export const KODE_INFORMASI = Object.keys(INFORMASI) as [KodeInformasi, ...KodeInformasi[]];
