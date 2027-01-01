export const STATUS_KESADARAN = ["Compos_Mentis", "Apatis", "Somnolen", "Sopor", "Koma"] as const;
export type StatusKesadaran = (typeof STATUS_KESADARAN)[number];

export const LABEL_KESADARAN: Record<StatusKesadaran, string> = {
  Compos_Mentis: "Compos mentis",
  Apatis: "Apatis",
  Somnolen: "Somnolen",
  Sopor: "Sopor",
  Koma: "Koma",
};

export const KUNCI_UKUR = [
  "tdSistolik", "tdDiastolik", "nadi", "respirasi", "suhu", "spo2", "gcsEye", "gcsVerbal", "gcsMotor", "skalaNyeri",
] as const;
export type KunciUkur = (typeof KUNCI_UKUR)[number];

export type UkuranVital = Record<KunciUkur, number | null>;

export interface TandaVital extends UkuranVital {
  mapArteri?: number;
  beratBadan?: number;
  tinggiBadan?: number;
}

export const PARAMETER_VITAL = ["td", "nadi", "respirasi", "suhu", "spo2", "gcsEye", "gcsVerbal", "gcsMotor", "skalaNyeri", "kesadaran"] as const;
export type ParameterVital = (typeof PARAMETER_VITAL)[number];

export const LABEL_PARAMETER: Record<ParameterVital, string> = {
  td: "Tekanan darah",
  nadi: "Nadi",
  respirasi: "Laju napas",
  suhu: "Suhu",
  spo2: "SpO₂",
  gcsEye: "GCS mata",
  gcsVerbal: "GCS verbal",
  gcsMotor: "GCS motorik",
  skalaNyeri: "Skala nyeri",
  kesadaran: "Kesadaran",
};

export const ALASAN_TIDAK_DINILAI = [
  "Terintubasi", "Tersedasi", "Menolak", "Tidak_Kooperatif", "Tidak_Terukur", "Kondisi_Setempat", "Palpasi", "Dinilai_CPOT", "Tidak_Diukur",
] as const;
export type AlasanTidakDinilai = (typeof ALASAN_TIDAK_DINILAI)[number];

export const LABEL_ALASAN: Record<AlasanTidakDinilai, string> = {
  Terintubasi: "Terintubasi atau trakeostomi",
  Tersedasi: "Tersedasi atau lumpuh karena obat",
  Menolak: "Pasien menolak",
  Tidak_Kooperatif: "Tidak kooperatif",
  Tidak_Terukur: "Tidak terbaca alat",
  Kondisi_Setempat: "Luka, bengkak, atau gips",
  Palpasi: "Palpasi, diastolik tidak terdengar",
  Dinilai_CPOT: "Dinilai dengan CPOT",
  Tidak_Diukur: "Tidak diukur kali ini",
};

const ALAT: readonly AlasanTidakDinilai[] = ["Tidak_Terukur", "Kondisi_Setempat", "Menolak", "Tidak_Kooperatif", "Tidak_Diukur"];

export const ALASAN_PER_PARAMETER: Record<ParameterVital, readonly AlasanTidakDinilai[]> = {
  td: ["Palpasi", ...ALAT],
  nadi: ALAT,
  respirasi: ALAT,
  suhu: ALAT,
  spo2: ALAT,
  gcsEye: ["Kondisi_Setempat", "Tersedasi", "Tidak_Diukur"],
  gcsVerbal: ["Terintubasi", "Tersedasi", "Kondisi_Setempat", "Tidak_Diukur"],
  gcsMotor: ["Tersedasi", "Kondisi_Setempat", "Tidak_Diukur"],
  skalaNyeri: ["Tersedasi", "Terintubasi", "Tidak_Kooperatif", "Menolak", "Tidak_Diukur"],
  kesadaran: ["Tersedasi", "Tidak_Diukur"],
};

export const alasanBerlaku = (parameter: ParameterVital, alasan: AlasanTidakDinilai): boolean =>
  ALASAN_PER_PARAMETER[parameter].includes(alasan) || (parameter === "skalaNyeri" && alasan === "Dinilai_CPOT");

export type TidakDinilai = Partial<Record<ParameterVital, AlasanTidakDinilai>>;

export interface Pengukuran {
  vitalSigns: TandaVital;
  statusKesadaran: StatusKesadaran | null;
  tidakDinilai: TidakDinilai;
}

export function bernilai(parameter: ParameterVital, { vitalSigns: v, statusKesadaran }: Omit<Pengukuran, "tidakDinilai">): boolean {
  if (parameter === "td") return v.tdSistolik !== null;
  if (parameter === "kesadaran") return statusKesadaran !== null;
  return v[parameter] !== null;
}

export const diperiksa = (parameter: ParameterVital, pengukuran: Pengukuran): boolean => {
  const alasan = pengukuran.tidakDinilai[parameter];
  return bernilai(parameter, pengukuran) || (alasan !== undefined && alasan !== "Tidak_Diukur");
};

export const jumlahBernilai = (pengukuran: Omit<Pengukuran, "tidakDinilai">): number =>
  PARAMETER_VITAL.filter((p) => bernilai(p, pengukuran)).length;
