import type { CpptJenis, CpptProfesi } from "@/lib/schemas/cppt/cppt";

const PROFESI_PEGAWAI: Readonly<Record<string, CpptProfesi>> = {
  Dokter: "Dokter",
  "Dokter Gigi": "Dokter",
  "Dokter Spesialis": "Dokter",
  Perawat: "Perawat",
  Bidan: "Bidan",
  Apoteker: "Apoteker",
  Nutrisionis: "Gizi",
  Fisioterapis: "Fisioterapi",
};

const PROFESI_PERAN: readonly CpptProfesi[] = ["Dokter", "Perawat", "Bidan", "Apoteker"];

const UNIT_WAJIB_VERIFIKASI: readonly string[] = ["IGD", "RawatInap"];

export const profesiPenulis = (profesiPegawai: string | null | undefined, roles: readonly string[]): CpptProfesi =>
  PROFESI_PEGAWAI[profesiPegawai ?? ""] ?? PROFESI_PERAN.find((p) => roles.includes(p)) ?? "Lainnya";

export const wajibVerifikasi = (unit: string, jenis: CpptJenis): boolean =>
  jenis === "TBAK" || UNIT_WAJIB_VERIFIKASI.includes(unit);

export const bisaVerifikasi = (roles: readonly string[]): boolean => roles.includes("Dokter");
