import { STATUS_DI_FARMASI, STATUS_GUGUR, type StatusAntrean } from "@/lib/schemas/antrean/nilai";

export type KeadaanResep = "tanpa" | "menunggu" | "disiapkan" | "selesai";

const BELUM_DITELAAH = ["Menunggu", "Diterima"];
const DISIAPKAN = ["Ditelaah", "Siap Diserahkan"];

export function keadaanResep(status: readonly string[]): KeadaanResep {
  const ada = (dicari: readonly string[]) => status.some((s) => dicari.includes(s));
  if (ada(DISIAPKAN)) return "disiapkan";
  if (ada(BELUM_DITELAAH)) return "menunggu";
  if (ada(["Selesai"])) return "selesai";
  return ada(["Dikembalikan"]) ? "menunggu" : "tanpa";
}

export const resepBerjalan = (resep: KeadaanResep): boolean => resep === "menunggu" || resep === "disiapkan";

const SUDAH_DIPERIKSA: readonly StatusAntrean[] = ["DilayaniPoli", ...STATUS_DI_FARMASI, "Selesai"];

export type HalanganNomor = "gugur" | "hariLain" | "belumDiperiksa" | "belumAdaResep" | "sudahDiserahkan" | "sudahDitutup";

export interface KeadaanKunjungan {
  status: StatusAntrean;
  untukHariIni: boolean;
  resep: KeadaanResep;
}

export function halanganNomorFarmasi({ status, untukHariIni, resep }: KeadaanKunjungan): HalanganNomor | null {
  if (STATUS_GUGUR.includes(status)) return "gugur";
  if (!untukHariIni) return "hariLain";
  if (resep === "selesai") return "sudahDiserahkan";
  if (!SUDAH_DIPERIKSA.includes(status)) return "belumDiperiksa";
  if (resep === "tanpa") return "belumAdaResep";
  return status === "Selesai" ? "sudahDitutup" : null;
}
