import type { Rentang } from "@/lib/vital/batas";

export const MODE_VENTILATOR = [
  "AC_Volume", "AC_Tekanan", "PRVC", "SIMV_Volume", "SIMV_Tekanan", "PS", "CPAP", "Bilevel", "APRV", "HFOV", "Lainnya",
] as const;
export type ModeVentilator = (typeof MODE_VENTILATOR)[number];

export const LABEL_MODE: Record<ModeVentilator, { label: string; singkat: string }> = {
  AC_Volume: { label: "Assist control, volume (VC)", singkat: "VC" },
  AC_Tekanan: { label: "Assist control, tekanan (PC)", singkat: "PC" },
  PRVC: { label: "Volume terjamin, tekanan diatur (PRVC)", singkat: "PRVC" },
  SIMV_Volume: { label: "SIMV, volume", singkat: "SIMV-VC" },
  SIMV_Tekanan: { label: "SIMV, tekanan", singkat: "SIMV-PC" },
  PS: { label: "Pressure support (PS)", singkat: "PS" },
  CPAP: { label: "CPAP", singkat: "CPAP" },
  Bilevel: { label: "BiPAP atau BiLevel", singkat: "BiPAP" },
  APRV: { label: "APRV", singkat: "APRV" },
  HFOV: { label: "Osilasi frekuensi tinggi (HFOV)", singkat: "HFOV" },
  Lainnya: { label: "Mode lain, tulis di CPPT", singkat: "Lain" },
};

const ANGKA_KONVENSIONAL = ["ventTidal", "ventLaju", "ventTekanan", "ventPeep", "ventPuncak", "ventPlato"] as const;
const ANGKA_OSILASI = ["ventFrekuensi", "ventAmplitudo", "ventRerata"] as const;
export const ANGKA_VENTILATOR = [...ANGKA_KONVENSIONAL, ...ANGKA_OSILASI] as const;
export type AngkaVentilator = (typeof ANGKA_VENTILATOR)[number];

export const BATAS_VENTILATOR: Record<AngkaVentilator, { nama: string; rentang: Rentang; satuKoma?: true }> = {
  ventTidal: { nama: "Volume tidal", rentang: [1, 2000] },
  ventLaju: { nama: "Laju ventilator", rentang: [1, 150] },
  ventTekanan: { nama: "Tekanan di atas PEEP", rentang: [0, 80] },
  ventPeep: { nama: "PEEP", rentang: [0, 40] },
  ventPuncak: { nama: "Tekanan puncak", rentang: [1, 100] },
  ventPlato: { nama: "Tekanan plato", rentang: [1, 80] },
  ventFrekuensi: { nama: "Frekuensi", rentang: [3, 20], satuKoma: true },
  ventAmplitudo: { nama: "Amplitudo", rentang: [5, 120] },
  ventRerata: { nama: "Tekanan rata-rata", rentang: [3, 55], satuKoma: true },
};

export type SetelanVentilator = { mode: ModeVentilator } & Record<AngkaVentilator, number | null>;

export const ANGKA_ALAT = ["ventLaju", "ventTekanan", "ventPeep", ...ANGKA_OSILASI] as const satisfies readonly AngkaVentilator[];
export type SetelanAlat = Pick<SetelanVentilator, "mode" | (typeof ANGKA_ALAT)[number]>;

export const setelanAlat = ({ mode, ventLaju, ventTekanan, ventPeep, ventFrekuensi, ventAmplitudo, ventRerata }: SetelanVentilator): SetelanAlat => ({
  mode, ventLaju, ventTekanan, ventPeep, ventFrekuensi, ventAmplitudo, ventRerata,
});

export const berosilasi = (mode: ModeVentilator | null): boolean => mode === "HFOV";

export const angkaMode = (mode: ModeVentilator | null): readonly AngkaVentilator[] => (berosilasi(mode) ? ANGKA_OSILASI : ANGKA_KONVENSIONAL);

export const samaSetelan = (a: SetelanVentilator | null, b: SetelanVentilator | null): boolean =>
  a?.mode === b?.mode && ANGKA_VENTILATOR.every((ukuran) => a?.[ukuran] === b?.[ukuran]);

const diAtas = (nilai: number | null, pembanding: number | null): boolean => nilai !== null && pembanding !== null && nilai > pembanding;

export function galatVentilator(setelan: SetelanVentilator): Partial<Record<AngkaVentilator, string>> {
  const { mode, ventPeep, ventPuncak, ventPlato } = setelan;
  const dipakai = angkaMode(mode);
  const berlebih = ANGKA_VENTILATOR.filter((ukuran) => setelan[ukuran] !== null && !dipakai.includes(ukuran));
  return {
    ...Object.fromEntries(berlebih.map((ukuran) => [ukuran, "Tidak dipakai di mode ini"])),
    ...(diAtas(ventPeep, ventPuncak) && { ventPuncak: "Tidak bisa di bawah PEEP" }),
    ...(ventPlato !== null && ventPeep !== null && !diAtas(ventPlato, ventPeep) && { ventPlato: "Harus lebih tinggi dari PEEP" }),
    ...(diAtas(ventPlato, ventPuncak) && { ventPlato: "Tidak bisa di atas tekanan puncak" }),
  };
}

export const tekananDorong = ({ ventPlato, ventPeep }: SetelanVentilator): number | null =>
  ventPlato === null || ventPeep === null ? null : ventPlato - ventPeep;

export interface EpisodeVentilator {
  mulaiAt: string;
  selesaiAt: string | null;
}

const menit = (waktu: string): string => waktu.slice(0, 16);

export const ventilatorPada = <T extends EpisodeVentilator>(episode: readonly T[], waktu: string): T | null =>
  episode.find(({ mulaiAt, selesaiAt }) => menit(mulaiAt) <= menit(waktu) && (selesaiAt === null || menit(waktu) <= menit(selesaiAt))) ?? null;

const TINGGI_RUMUS: Rentang = [130, 220];
const DASAR_BERAT = { L: 50, P: 45.5 } as const;

export function beratPrediksi(jenisKelamin: string | null, tinggi: number | null): number | null {
  if ((jenisKelamin !== "L" && jenisKelamin !== "P") || tinggi === null || tinggi < TINGGI_RUMUS[0] || tinggi > TINGGI_RUMUS[1]) return null;
  return Math.round((DASAR_BERAT[jenisKelamin] + 0.91 * (tinggi - 152.4)) * 10) / 10;
}
