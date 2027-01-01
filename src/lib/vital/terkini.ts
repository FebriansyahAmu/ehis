import { diperiksa, type ParameterVital, type Pengukuran } from "./parameter";

export interface PengukuranBerwaktu extends Pengukuran {
  waktuObservasi: string;
}

type UkuranBadan = "beratBadan" | "tinggiBadan";

export interface VitalTerkini extends Pengukuran {
  waktu: Partial<Record<ParameterVital | UkuranBadan, string>>;
}

const KELOMPOK: readonly (readonly ParameterVital[])[] = [
  ["td"], ["nadi"], ["respirasi"], ["suhu"], ["spo2"], ["gcsEye", "gcsVerbal", "gcsMotor"], ["skalaNyeri"], ["kesadaran"],
];

export const tanpaUkuran = (): VitalTerkini => ({
  vitalSigns: {
    tdSistolik: null, tdDiastolik: null, nadi: null, respirasi: null, suhu: null, spo2: null,
    gcsEye: null, gcsVerbal: null, gcsMotor: null, skalaNyeri: null,
  },
  statusKesadaran: null,
  tidakDinilai: {},
  waktu: {},
});

function salin(ke: VitalTerkini, dari: PengukuranBerwaktu, parameter: ParameterVital): void {
  const { vitalSigns: v, statusKesadaran, tidakDinilai } = dari;
  const alasan = tidakDinilai[parameter];
  if (parameter === "td") {
    ke.vitalSigns.tdSistolik = v.tdSistolik;
    ke.vitalSigns.tdDiastolik = v.tdDiastolik;
  } else if (parameter === "kesadaran") ke.statusKesadaran = statusKesadaran;
  else ke.vitalSigns[parameter] = v[parameter];
  if (alasan) ke.tidakDinilai[parameter] = alasan;
  ke.waktu[parameter] = dari.waktuObservasi;
}

export function susunTerkini(terbaruDulu: readonly PengukuranBerwaktu[]): VitalTerkini | null {
  if (terbaruDulu.length === 0) return null;
  const hasil = tanpaUkuran();
  for (const anggota of KELOMPOK) {
    const sumber = terbaruDulu.find((baris) => anggota.some((p) => diperiksa(p, baris)));
    if (sumber) anggota.forEach((p) => salin(hasil, sumber, p));
  }
  for (const ukuran of ["beratBadan", "tinggiBadan"] as const) {
    const sumber = terbaruDulu.find((baris) => baris.vitalSigns[ukuran]);
    if (!sumber) continue;
    hasil.vitalSigns[ukuran] = sumber.vitalSigns[ukuran];
    hasil.waktu[ukuran] = sumber.waktuObservasi;
  }
  return hasil;
}
