import type { StatusAkun } from "@/lib/schemas/user";
import { careUnitsFromUnitKerja } from "@/lib/auth/careUnit";
import { PERAN_BERUNIT, cfgPeran, peranAdministrator, type KelompokPeran } from "@/lib/pengguna/peran";

const TERIKAT_UNIT: readonly KelompokPeran[] = ["klinis", "perangkat"];

export interface PelakuAkun {
  userId: string;
  isSuperuser: boolean;
}

interface SasaranAkun {
  id: string;
  roles: readonly string[];
}

export function halanganAkun(pelaku: PelakuAkun, sasaran: SasaranAkun): string | null {
  return peranAdministrator(sasaran.roles) && !pelaku.isSuperuser ? "Akun administrator hanya bisa diubah oleh administrator" : null;
}

export function halanganPeranStatus(pelaku: PelakuAkun, sasaran: SasaranAkun): string | null {
  if (sasaran.id === pelaku.userId) return "Peran dan status akun sendiri hanya bisa diubah oleh petugas lain";
  return halanganAkun(pelaku, sasaran);
}

export function halanganBeriPeran(pelaku: PelakuAkun, roles: readonly string[]): string | null {
  return peranAdministrator(roles) && !pelaku.isSuperuser ? "Peran Administrator hanya bisa diberikan oleh administrator" : null;
}

export const tanpaUnitRawat = (roles: readonly string[], unitKerja: string | null): boolean =>
  roles.some((r) => PERAN_BERUNIT.includes(r)) &&
  roles.every((r) => TERIKAT_UNIT.includes(cfgPeran(r).kelompok)) &&
  careUnitsFromUnitKerja(unitKerja).length === 0;

export function perhatianAkun({ status, roles, unitKerja }: { status: StatusAkun; roles: readonly string[]; unitKerja: string | null }): string | null {
  if (status !== "Active") return null;
  if (roles.length === 0) return "Belum punya peran, jadi belum bisa membuka modul apa pun";
  if (tanpaUnitRawat(roles, unitKerja)) return "Unit kerjanya belum memuat IGD, Rawat Jalan, atau Rawat Inap, jadi rekam medis belum bisa dibuka";
  return null;
}
