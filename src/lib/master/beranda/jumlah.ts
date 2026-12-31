export const IZIN_JUMLAH = {
  unit: "master.ruangan",
  ruangan: "master.ruangan",
  tempatTidur: "master.ruangan",
  dokter: "master.dokter",
  dokterAktif: "master.dokter",
  jadwalDokter: "master.dokter",
  pegawai: "master.pegawai",
  akunAktif: "master.pengguna",
  obat: "master.katalog",
  bmhp: "master.katalog",
  tindakan: "master.katalog",
  laboratorium: "master.katalog",
  radiologi: "master.katalog",
  keperawatan: "master.katalog",
  asesmen: "master.katalog",
  icd: "master.icd",
  skalaRisiko: "master.skala",
  skalaPenyakit: "master.skala",
  kriteriaIntensif: "master.skala",
  triase: "master.triase",
  enumStatus: "master.konfigurasi",
  templateAnamnesis: "master.konfigurasi",
  paket: "master.tarif",
} as const satisfies Record<string, string>;

export type KunciJumlah = keyof typeof IZIN_JUMLAH;

export type JumlahMaster = Partial<Record<KunciJumlah, number>>;
