export type JenisPenerima = "Petugas" | "Pasien" | "Keluarga";

export const LABEL_PENERIMA: Record<JenisPenerima, string> = {
  Petugas: "Petugas ruangan",
  Pasien: "Pasien sendiri",
  Keluarga: "Keluarga atau pengantar",
};

export function penerimaBoleh({ unit, isObatPulang }: { unit: string; isObatPulang: boolean }): JenisPenerima[] {
  if (unit === "RawatInap" && !isObatPulang) return ["Petugas"];
  return unit === "IGD" ? ["Petugas", "Pasien", "Keluarga"] : ["Pasien", "Keluarga", "Petugas"];
}
