interface ParameterAngka {
  kelompok: "Tanda vital" | "Laboratorium";
  label: string;
  satuan: string;
}

interface ParameterKeadaan {
  kelompok: "Alat dan obat";
  label: string;
  ada: string;
  tidak: string;
}

const vital = (label: string, satuan: string): ParameterAngka => ({ kelompok: "Tanda vital", label, satuan });
const lab = (label: string, satuan: string): ParameterAngka => ({ kelompok: "Laboratorium", label, satuan });
const keadaan = (label: string, ada: string, tidak: string): ParameterKeadaan => ({ kelompok: "Alat dan obat", label, ada, tidak });

export const ANGKA = {
  lajuNapas: vital("Laju napas", "x/menit"),
  nadi: vital("Nadi", "x/menit"),
  sistolik: vital("Tekanan darah sistolik", "mmHg"),
  map: vital("MAP", "mmHg"),
  spo2: vital("SpO₂", "%"),
  suhu: vital("Suhu", "°C"),
  gcs: vital("GCS", ""),
  ph: lab("pH darah", ""),
  paco2: lab("PaCO₂", "mmHg"),
  pao2: lab("PaO₂", "mmHg"),
  fio2: lab("FiO₂", "%"),
  rasioPf: lab("PaO₂:FiO₂", ""),
  laktat: lab("Laktat", "mmol/L"),
  natrium: lab("Natrium", "mEq/L"),
  kalium: lab("Kalium", "mEq/L"),
  kalsiumIon: lab("Kalsium ion", "mmol/L"),
  kreatinin: lab("Kreatinin", "mg/dL"),
} as const satisfies Record<string, ParameterAngka>;

export const KEADAAN = {
  ventilator: keadaan("Ventilator", "Memakai ventilator", "Tidak memakai ventilator"),
  ventilatorInvasif: keadaan("Ventilator invasif", "Memakai ventilator invasif", "Tidak memakai ventilator invasif"),
  vasoaktif: keadaan("Obat vasoaktif", "Ada resep obat vasoaktif yang berjalan", "Tidak ada resep obat vasoaktif yang berjalan"),
} as const satisfies Record<string, ParameterKeadaan>;

export type KodeAngka = keyof typeof ANGKA;
export type KodeKeadaan = keyof typeof KEADAAN;
export type KodeParameter = KodeAngka | KodeKeadaan;

const kunci = <T extends object>(isi: T) => Object.keys(isi) as [keyof T & string, ...(keyof T & string)[]];

export const KODE_ANGKA = kunci(ANGKA);
export const KODE_KEADAAN = kunci(KEADAAN);
export const PARAMETER: Readonly<Record<KodeParameter, ParameterAngka | ParameterKeadaan>> = { ...ANGKA, ...KEADAAN };
export const KELOMPOK_PARAMETER = ["Tanda vital", "Laboratorium", "Alat dan obat"] as const;

export const parameterAngka = (kode: KodeParameter): kode is KodeAngka => kode in ANGKA;
