import { ANGKA_ALAT, ANGKA_VENTILATOR, angkaMode, type AngkaVentilator, type ModeVentilator, type SetelanAlat, type SetelanVentilator } from "@/lib/intensif/pantau/ventilator";
import { keTeks } from "../../ttv/isianVital";

export type IsianVentilator = Record<AngkaVentilator, string> & { ventMode: ModeVentilator | null };

export const VENTILATOR_KOSONG: IsianVentilator = {
  ventMode: null, ventTidal: "", ventLaju: "", ventTekanan: "", ventPeep: "", ventPuncak: "", ventPlato: "", ventFrekuensi: "", ventAmplitudo: "", ventRerata: "",
};

export function gantiMode(ventMode: ModeVentilator | null): Partial<IsianVentilator> {
  const dipakai = angkaMode(ventMode);
  return { ventMode, ...Object.fromEntries(ANGKA_VENTILATOR.filter((ukuran) => !dipakai.includes(ukuran)).map((ukuran) => [ukuran, ""])) };
}

const angkaTerisi = (isian: IsianVentilator): boolean => ANGKA_VENTILATOR.some((ukuran) => isian[ukuran].trim() !== "");

export const ventilatorTerisi = (isian: IsianVentilator): boolean => isian.ventMode !== null || angkaTerisi(isian);

export const isianVentilatorDari = (setelan: SetelanVentilator | null): IsianVentilator => (setelan ? {
  ventMode: setelan.mode,
  ...(Object.fromEntries(ANGKA_VENTILATOR.map((ukuran) => [ukuran, keTeks(setelan[ukuran])])) as Record<AngkaVentilator, string>),
} : VENTILATOR_KOSONG);

export const samakanSetelan = (setelan: SetelanAlat): Partial<IsianVentilator> => ({
  ventMode: setelan.mode, ...Object.fromEntries(ANGKA_ALAT.map((ukuran) => [ukuran, keTeks(setelan[ukuran])])),
});

export const setelanDari = ({ ventMode }: IsianVentilator, angka: (ukuran: AngkaVentilator) => number | null): SetelanVentilator | null => ventMode && {
  mode: ventMode,
  ...(Object.fromEntries(ANGKA_VENTILATOR.map((ukuran) => [ukuran, angka(ukuran)])) as Record<AngkaVentilator, number | null>),
};

export const tanpaMode = (isian: IsianVentilator): { ventMode?: string } =>
  isian.ventMode === null && angkaTerisi(isian) ? { ventMode: "Pilih mode ventilatornya" } : {};
