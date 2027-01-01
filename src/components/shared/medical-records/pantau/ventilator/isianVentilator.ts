import { ANGKA_VENTILATOR, tanpaAngka, type AngkaVentilator, type ModeVentilator, type SetelanAlat, type SetelanVentilator } from "@/lib/intensif/pantau/ventilator";
import { keTeks } from "../../ttv/isianVital";

export type IsianVentilator = Record<AngkaVentilator, string> & { ventMode: ModeVentilator | null };

export const VENTILATOR_KOSONG: IsianVentilator = {
  ventMode: null, ventTidal: "", ventLaju: "", ventTekanan: "", ventPeep: "", ventPuncak: "", ventPlato: "",
};

export const gantiMode = (ventMode: ModeVentilator | null): Partial<IsianVentilator> => (tanpaAngka(ventMode) ? { ...VENTILATOR_KOSONG, ventMode } : { ventMode });

const angkaTerisi = (isian: IsianVentilator): boolean => ANGKA_VENTILATOR.some((ukuran) => isian[ukuran].trim() !== "");

export const ventilatorTerisi = (isian: IsianVentilator): boolean => isian.ventMode !== null || angkaTerisi(isian);

export const isianVentilatorDari = (setelan: SetelanVentilator | null): IsianVentilator => (setelan ? {
  ventMode: setelan.mode,
  ...(Object.fromEntries(ANGKA_VENTILATOR.map((ukuran) => [ukuran, keTeks(setelan[ukuran])])) as Record<AngkaVentilator, string>),
} : VENTILATOR_KOSONG);

export const samakanSetelan = ({ mode, ventLaju, ventTekanan, ventPeep }: SetelanAlat): Partial<IsianVentilator> => ({
  ventMode: mode, ventLaju: keTeks(ventLaju), ventTekanan: keTeks(ventTekanan), ventPeep: keTeks(ventPeep),
});

export const setelanDari = ({ ventMode }: IsianVentilator, angka: (ukuran: AngkaVentilator) => number | null): SetelanVentilator | null => ventMode && {
  mode: ventMode,
  ...(Object.fromEntries(ANGKA_VENTILATOR.map((ukuran) => [ukuran, angka(ukuran)])) as Record<AngkaVentilator, number | null>),
};

export const tanpaMode = (isian: IsianVentilator): { ventMode?: string } =>
  isian.ventMode === null && angkaTerisi(isian) ? { ventMode: "Pilih mode ventilatornya" } : {};
