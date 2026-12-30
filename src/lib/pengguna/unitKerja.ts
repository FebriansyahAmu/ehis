import { JENIS_INTENSIF, LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";

export const UNIT_KERJA: readonly string[] = [
  "IGD",
  "Rawat Jalan",
  "Rawat Inap",
  ...JENIS_INTENSIF.map((jenis) => LABEL_KELAS[jenis]),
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
