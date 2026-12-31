import { canAccessUnit, unitScopeBypassed } from "@/lib/auth/careUnit";
import type { AreaRawat } from "@/lib/kunjungan/areaRawat";

export type AksiArea = "baca" | "tulis";

export interface PetugasArea {
  areaKerja: readonly string[];
  pegawaiId: string;
}

export interface PosisiPasien {
  area: AreaRawat;
  areaLain: readonly AreaRawat[];
  dpjpPegawaiId: string | null;
}

export const diAreaPasien = ({ areaKerja }: Pick<PetugasArea, "areaKerja">, area: AreaRawat): boolean => areaKerja.includes(area);

export type PetugasCakupan = Parameters<typeof canAccessUnit>[0] & Pick<PetugasArea, "areaKerja">;

export const dalamCakupan = (petugas: PetugasCakupan, { unit, areaRawat }: { unit: string; areaRawat: AreaRawat }): boolean =>
  canAccessUnit(petugas, unit) || diAreaPasien(petugas, areaRawat);

export const petugasIntensif = (petugas: PetugasCakupan): boolean => unitScopeBypassed(petugas) || diAreaPasien(petugas, "Intensif");

export function bolehDiArea(petugas: PetugasArea, { area, areaLain, dpjpPegawaiId }: PosisiPasien, aksi: AksiArea): boolean {
  if (diAreaPasien(petugas, area)) return true;
  if (dpjpPegawaiId !== null && dpjpPegawaiId === petugas.pegawaiId) return true;
  return aksi === "baca" && areaLain.some((lain) => diAreaPasien(petugas, lain));
}
