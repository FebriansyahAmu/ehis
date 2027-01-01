import type { Pengukuran, TandaVital } from "./parameter";

type Gcs = Pick<TandaVital, "gcsEye" | "gcsVerbal" | "gcsMotor">;

export const totalGcs = ({ gcsEye, gcsVerbal, gcsMotor }: Gcs): number | null =>
  gcsEye === null || gcsVerbal === null || gcsMotor === null ? null : gcsEye + gcsVerbal + gcsMotor;

const TIDAK_DIUJI = "NT";

export function rincianGcs({ vitalSigns: v, tidakDinilai }: Pick<Pengukuran, "vitalSigns" | "tidakDinilai">): string | null {
  if (v.gcsEye === null && v.gcsVerbal === null && v.gcsMotor === null) return null;
  const verbal = v.gcsVerbal ?? (tidakDinilai.gcsVerbal === "Terintubasi" ? "T" : TIDAK_DIUJI);
  return `E${v.gcsEye ?? TIDAK_DIUJI} V${verbal} M${v.gcsMotor ?? TIDAK_DIUJI}`;
}

export const tulisGcs = (pengukuran: Pick<Pengukuran, "vitalSigns" | "tidakDinilai">): string | null => {
  const total = totalGcs(pengukuran.vitalSigns);
  return total === null ? rincianGcs(pengukuran) : String(total);
};
