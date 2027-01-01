import { canAccessUnit, unitScopeBypassed } from "@/lib/auth/careUnit";
import type { AreaRawat } from "@/lib/kunjungan/areaRawat";

export interface PetugasArea {
  areaKerja: readonly string[];
}

export type PetugasCakupan = Parameters<typeof canAccessUnit>[0] & PetugasArea;

export const diAreaPasien = ({ areaKerja }: PetugasArea, area: AreaRawat): boolean => areaKerja.includes(area);

export const dalamCakupan = (petugas: PetugasCakupan, { unit, areaRawat }: { unit: string; areaRawat: AreaRawat }): boolean =>
  canAccessUnit(petugas, unit) || diAreaPasien(petugas, areaRawat);

export const petugasArea = (petugas: PetugasCakupan, area: AreaRawat): boolean => unitScopeBypassed(petugas) || diAreaPasien(petugas, area);

export const petugasIntensif = (petugas: PetugasCakupan): boolean => petugasArea(petugas, "Intensif");
