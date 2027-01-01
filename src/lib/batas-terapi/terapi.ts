export const TERAPI = {
  Intensif: "Perawatan di ruang intensif",
  Disritmia: "Pengendalian gangguan irama jantung",
  Intubasi: "Intubasi trakea",
  Ventilasi: "Ventilasi mekanis",
  Vasoaktif: "Obat vasoaktif",
  NutrisiParenteral: "Nutrisi parenteral",
  OrganBuatan: "Alat pengganti organ, termasuk dialisis",
  Transplantasi: "Transplantasi organ",
  Transfusi: "Transfusi darah",
  MonitorInvasif: "Pemantauan invasif",
  Antibiotik: "Antibiotik",
} as const;
export type KodeTerapi = keyof typeof TERAPI;
export const KODE_TERAPI = Object.keys(TERAPI) as [KodeTerapi, ...KodeTerapi[]];

export const KEPUTUSAN_TERAPI = ["TidakDimulai", "Dihentikan"] as const;
export type KeputusanTerapi = (typeof KEPUTUSAN_TERAPI)[number];
export const LABEL_KEPUTUSAN: Record<KeputusanTerapi, string> = { TidakDimulai: "Tidak dimulai", Dihentikan: "Dihentikan" };

export type TerapiDibatasi = Readonly<Partial<Record<KodeTerapi, KeputusanTerapi>>>;

export const TETAP_DIBERIKAN = ["Oksigen", "Nutrisi enteral", "Cairan kristaloid"] as const;

export const daftarDibatasi = (terapi: TerapiDibatasi): { kode: KodeTerapi; nama: string; keputusan: KeputusanTerapi }[] =>
  KODE_TERAPI.flatMap((kode) => {
    const keputusan = terapi[kode];
    return keputusan ? [{ kode, nama: TERAPI[kode], keputusan }] : [];
  });

export const tulisDibatasi = (terapi: TerapiDibatasi): string =>
  daftarDibatasi(terapi).map(({ nama, keputusan }) => `${nama} (${LABEL_KEPUTUSAN[keputusan].toLowerCase()})`).join(", ");
