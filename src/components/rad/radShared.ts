// Radiologi — kosakata bersama landing, detail order, dan QC & manajemen.

/** Label modalitas pada data contoh QC & manajemen (order nyata memakai kode XR/CT/US/…). */
export type Modalitas =
  | "Konvensional"
  | "USG"
  | "CT"
  | "MRI"
  | "Fluoroskopi"
  | "Mammografi"
  | "DEXA";

export type UrgensisRad = "CITO" | "Semi_Cito" | "Rutin";
export type UnitAsalRad = "IGD" | "Rawat Inap" | "Rawat Jalan";

/** Target waktu layanan (menit) sejak order dibuat sampai laporan dirilis. */
export const TAT_TARGET_MENIT: Record<UrgensisRad, number> = {
  CITO: 60,
  Semi_Cito: 180,
  Rutin: 360,
};
