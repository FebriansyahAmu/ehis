export const UNIT_KERJA: readonly string[] = [
  "IGD",
  "Rawat Jalan",
  "Rawat Inap",
  "ICU",
  "Farmasi",
  "Laboratorium",
  "Radiologi",
  "Kasir",
  "Registrasi",
  "Sistem",
];

export const pisahUnitKerja = (teks: string | null): string[] =>
  (teks ?? "").split(",").map((unit) => unit.trim()).filter(Boolean);

export const gabungUnitKerja = (unit: readonly string[]): string => unit.join(", ");
