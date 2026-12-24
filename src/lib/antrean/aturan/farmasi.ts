import { STATUS_DI_FARMASI, STATUS_GUGUR, type StatusAntrean } from "@/lib/schemas/antrean/nilai";

export type KeadaanResep = "tanpa" | "menunggu" | "disiapkan" | "selesai";

const BELUM_DITELAAH: readonly string[] = ["Menunggu", "Diterima"];
export const DISIAPKAN: readonly string[] = ["Ditelaah", "Siap Diserahkan"];
export const RESEP_BERJALAN: readonly string[] = [...BELUM_DITELAAH, ...DISIAPKAN];

export function keadaanResep(status: readonly string[]): KeadaanResep {
  const ada = (dicari: readonly string[]) => status.some((s) => dicari.includes(s));
  if (ada(DISIAPKAN)) return "disiapkan";
  if (ada(BELUM_DITELAAH)) return "menunggu";
  if (ada(["Selesai"])) return "selesai";
  return ada(["Dikembalikan"]) ? "menunggu" : "tanpa";
}

export const resepBerjalan = (resep: KeadaanResep): boolean => resep === "menunggu" || resep === "disiapkan";

export interface AsalObat {
  status: string;
  depoKode: string | null;
  depoNama: string;
}

function obatDiambil(resep: readonly AsalObat[]): AsalObat[] {
  const disiapkan = resep.filter((r) => DISIAPKAN.includes(r.status));
  return disiapkan.length > 0 ? disiapkan : resep.filter((r) => BELUM_DITELAAH.includes(r.status));
}

const dilayaniDi = (obat: readonly AsalObat[], depo: readonly string[]): boolean =>
  depo.length === 0 || obat.some(({ depoKode }) => depoKode === null || depo.includes(depoKode));

export function depoLain(resep: readonly AsalObat[], dilayani: readonly string[]): string | null {
  const obat = obatDiambil(resep);
  return obat.length === 0 || dilayaniDi(obat, dilayani) ? null : obat[0].depoNama;
}

export interface PosFarmasi {
  id: string;
  depo: readonly string[];
}

export function posMelayani(resep: readonly AsalObat[], pos: readonly PosFarmasi[]): PosFarmasi[] {
  const obat = obatDiambil(resep);
  return pos.filter(({ depo }) => obat.length === 0 || dilayaniDi(obat, depo));
}

export function depoSeurutan(resep: readonly AsalObat[], pos: readonly PosFarmasi[]): string[] {
  const melayani = posMelayani(resep, pos);
  return melayani.some(({ depo }) => depo.length === 0) ? [] : [...new Set(melayani.flatMap(({ depo }) => depo))];
}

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
