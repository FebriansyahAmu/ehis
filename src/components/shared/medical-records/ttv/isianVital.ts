import { samaIsi, type IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { IsiPantau } from "@/lib/intensif/pantau/isi";
import { galatIsian, type GalatIsian } from "@/lib/schemas/galatIsian";
import { ObservationInput } from "@/lib/schemas/observation";
import { toLocalInputValue } from "@/lib/time/localTime";
import { NAMA_UKURAN, galatTandaVital, galatUkuran, perluDicek, type KelompokUmur, type UkuranBerbatas } from "@/lib/vital/batas";
import {
  KUNCI_UKUR, PARAMETER_VITAL, bernilai, type AlasanTidakDinilai, type ParameterVital, type Pengukuran, type StatusKesadaran, type TidakDinilai,
} from "@/lib/vital/parameter";

export interface IsianVital extends Record<UkuranBerbatas, string> {
  kesadaran: StatusKesadaran | null;
  tidakDinilai: TidakDinilai;
  waktu: string | null;
}

export const DRAF_VITAL = jenisDraf<IsianBerdasar<IsianVital>>("tanda-vital", "Tanda vital");

const UKURAN = [...KUNCI_UKUR, "mapArteri", "beratBadan", "tinggiBadan"] as const satisfies readonly UkuranBerbatas[];

const KOSONG: Record<UkuranBerbatas, string> = {
  tdSistolik: "", tdDiastolik: "", mapArteri: "", nadi: "", respirasi: "", suhu: "", spo2: "", gcsEye: "", gcsVerbal: "", gcsMotor: "", skalaNyeri: "",
  beratBadan: "", tinggiBadan: "",
};

export const isianKosong = (): IsianVital => ({ ...KOSONG, kesadaran: null, tidakDinilai: {}, waktu: null });

export const samaIsianVital = (a: IsianVital, b: IsianVital): boolean => samaIsi({ ...a, waktu: null }, { ...b, waktu: null });

export const keTeks = (nilai: number | null | undefined): string => (nilai == null ? "" : String(nilai).replace(".", ","));

export function isianDari({ vitalSigns, statusKesadaran, tidakDinilai, waktuObservasi }: Pengukuran & { waktuObservasi: string }): IsianVital {
  return {
    ...(Object.fromEntries(UKURAN.map((u) => [u, keTeks(vitalSigns[u])])) as Record<UkuranBerbatas, string>),
    kesadaran: statusKesadaran,
    tidakDinilai,
    waktu: toLocalInputValue(waktuObservasi),
  };
}

export function keAngka(teks: string): number | null {
  const rapi = teks.trim().replace(",", ".");
  return rapi === "" ? null : Number(rapi);
}

export function pengukuranDari(isian: IsianVital): Pengukuran {
  const nilai = Object.fromEntries(UKURAN.map((u) => [u, keAngka(isian[u])])) as Record<UkuranBerbatas, number | null>;
  const { mapArteri, beratBadan, tinggiBadan, ...ukur } = nilai;
  return {
    vitalSigns: { ...ukur, mapArteri: mapArteri ?? undefined, beratBadan: beratBadan ?? undefined, tinggiBadan: tinggiBadan ?? undefined },
    statusKesadaran: isian.kesadaran,
    tidakDinilai: isian.tidakDinilai,
  };
}

export function galatSatuUkuran(isian: IsianVital, ukuran: UkuranBerbatas, kelompok: KelompokUmur | null): string | null {
  const nilai = keAngka(isian[ukuran]);
  if (nilai === null) return null;
  return Number.isNaN(nilai) ? `${NAMA_UKURAN[ukuran]} diisi dengan angka` : galatUkuran(ukuran, nilai, kelompok);
}

export function jarangTerjadi(isian: IsianVital, ukuran: UkuranBerbatas, kelompok: KelompokUmur | null): boolean {
  const nilai = keAngka(isian[ukuran]);
  return nilai !== null && galatSatuUkuran(isian, ukuran, kelompok) === null && perluDicek(ukuran, nilai, kelompok);
}

export type HasilPeriksa = { galat: GalatIsian; isi: null } | { galat: null; isi: ObservationInput };

export function periksaIsian(isian: IsianVital, kelompok: KelompokUmur | null, pantau: IsiPantau | null = null): HasilPeriksa {
  const { vitalSigns, statusKesadaran, tidakDinilai } = pengukuranDari(isian);
  const bukanAngka = UKURAN.filter((u) => Number.isNaN(vitalSigns[u])).map((u) => [u, galatSatuUkuran(isian, u, kelompok)] as const);
  const terbaca = Object.fromEntries(Object.entries(vitalSigns).map(([u, n]) => [u, Number.isNaN(n) ? null : n])) as unknown as typeof vitalSigns;
  const hasil = ObservationInput.safeParse({ ...vitalSigns, statusKesadaran, tidakDinilai, waktuObservasi: isian.waktu ?? undefined, pantau });
  const galat = { ...galatIsian(hasil), ...galatTandaVital(terbaca, kelompok), ...Object.fromEntries(bukanAngka) };
  return hasil.success && Object.keys(galat).length === 0 ? { galat: null, isi: hasil.data } : { galat, isi: null };
}

const TERKAIT: Record<ParameterVital, readonly UkuranBerbatas[]> = {
  td: ["tdSistolik", "tdDiastolik"],
  nadi: ["nadi"],
  respirasi: ["respirasi"],
  suhu: ["suhu"],
  spo2: ["spo2"],
  gcsEye: ["gcsEye"],
  gcsVerbal: ["gcsVerbal"],
  gcsMotor: ["gcsMotor"],
  skalaNyeri: ["skalaNyeri"],
  kesadaran: [],
};

const dikosongkan = (parameter: ParameterVital, alasan: AlasanTidakDinilai): readonly UkuranBerbatas[] =>
  alasan === "Palpasi" ? ["tdDiastolik"] : TERKAIT[parameter];

export function pilihAlasan(isian: IsianVital, parameter: ParameterVital, alasan: AlasanTidakDinilai | null): Partial<IsianVital> {
  const lainnya: TidakDinilai = Object.fromEntries(Object.entries(isian.tidakDinilai).filter(([p]) => p !== parameter));
  if (alasan === null) return { tidakDinilai: lainnya };
  return {
    ...Object.fromEntries(dikosongkan(parameter, alasan).map((u) => [u, ""])),
    ...(parameter === "kesadaran" && { kesadaran: null }),
    tidakDinilai: { ...lainnya, [parameter]: alasan },
  };
}

const terisi = (isian: IsianVital, parameter: ParameterVital): boolean =>
  bernilai(parameter, pengukuranDari(isian)) || TERKAIT[parameter].some((u) => isian[u].trim() !== "");

export const belumDiisi = (isian: IsianVital): ParameterVital[] =>
  PARAMETER_VITAL.filter((p) => !terisi(isian, p) && !isian.tidakDinilai[p]);

export const sisanyaTidakDiukur = (isian: IsianVital, parameter: readonly ParameterVital[] = belumDiisi(isian)): Partial<IsianVital> => ({
  tidakDinilai: { ...isian.tidakDinilai, ...Object.fromEntries(parameter.map((p) => [p, "Tidak_Diukur"])) },
});

export const medanBerubah = (perubahan: Partial<IsianVital>): object => ({
  ...perubahan,
  ...("tidakDinilai" in perubahan && Object.fromEntries(PARAMETER_VITAL.map((p) => [p, true]))),
  ...(("tdSistolik" in perubahan || "tdDiastolik" in perubahan || "tidakDinilai" in perubahan) && { td: true, tdSistolik: true, tdDiastolik: true }),
  ...("waktu" in perubahan && { waktuObservasi: true }),
});
