import { SUPERUSER_ROLE_KEYS } from "@/lib/auth/superuser";

export type UserRole =
  | "Admin"
  | "Dokter"
  | "Perawat"
  | "Apoteker"
  | "Radiografer"
  | "Analis"
  | "SpPK"
  | "SpRad"
  | "Kasir"
  | "Registrasi"
  | "Anjungan"
  | "AnjunganFarmasi"
  | "Display"
  | "DisplayPoli"
  | "DisplayFarmasi";

export type KelompokPeran = "sistem" | "klinis" | "penunjang" | "administrasi" | "perangkat";

interface Warna {
  bg: string;
  text: string;
}

export interface PeranCfg extends Warna {
  label: string;
  desc: string;
  kelompok: KelompokPeran;
}

export const LABEL_KELOMPOK: Record<KelompokPeran, string> = {
  sistem: "Sistem",
  klinis: "Pelayanan klinis",
  penunjang: "Penunjang",
  administrasi: "Administrasi",
  perangkat: "Mesin dan layar",
};

const WARNA: Record<KelompokPeran, Warna> = {
  sistem: { bg: "bg-rose-50", text: "text-rose-800" },
  klinis: { bg: "bg-emerald-50", text: "text-emerald-800" },
  penunjang: { bg: "bg-sky-50", text: "text-sky-800" },
  administrasi: { bg: "bg-amber-50", text: "text-amber-800" },
  perangkat: { bg: "bg-slate-100", text: "text-slate-700" },
};

const peran = (kelompok: KelompokPeran, label: string, desc: string): PeranCfg => ({ kelompok, label, desc, ...WARNA[kelompok] });

export const ROLE_CFG: Record<UserRole, PeranCfg> = {
  Admin: peran("sistem", "Administrator", "Akses penuh ke semua modul"),
  Dokter: peran("klinis", "Dokter", "DPJP dan dokter umum"),
  Perawat: peran("klinis", "Perawat", "Asuhan keperawatan"),
  Apoteker: peran("penunjang", "Apoteker", "Pelayanan farmasi"),
  Radiografer: peran("penunjang", "Radiografer", "Pemeriksaan radiologi"),
  Analis: peran("penunjang", "Analis Lab", "Sampel dan hasil lab"),
  SpPK: peran("penunjang", "Sp. Patologi Klinik", "Validasi hasil lab"),
  SpRad: peran("penunjang", "Sp. Radiologi", "Ekspertise radiologi"),
  Kasir: peran("administrasi", "Kasir", "Tagihan dan pembayaran"),
  Registrasi: peran("administrasi", "Registrasi", "Pendaftaran pasien"),
  Anjungan: peran("perangkat", "Anjungan", "Mesin anjungan pendaftaran"),
  AnjunganFarmasi: peran("perangkat", "Anjungan Farmasi", "Mesin anjungan farmasi"),
  Display: peran("perangkat", "Display", "Layar TV antrean"),
  DisplayPoli: peran("perangkat", "Display Poli", "Layar TV poliklinik"),
  DisplayFarmasi: peran("perangkat", "Display Farmasi", "Layar TV farmasi"),
};

export const PERAN_ADMIN: UserRole = "Admin";
export const PERAN_BERUNIT: readonly string[] = ["Dokter", "Perawat"] satisfies UserRole[];
export const SEMUA_PERAN = Object.keys(ROLE_CFG) as UserRole[];

export const PERAN_PER_KELOMPOK = (Object.keys(LABEL_KELOMPOK) as KelompokPeran[]).map((kelompok) => ({
  kelompok,
  label: LABEL_KELOMPOK[kelompok],
  peran: SEMUA_PERAN.filter((kunci) => ROLE_CFG[kunci].kelompok === kelompok),
}));

export const dikenal = (kunci: string): kunci is UserRole => Object.hasOwn(ROLE_CFG, kunci);

export const cfgPeran = (kunci: string): PeranCfg =>
  dikenal(kunci) ? ROLE_CFG[kunci] : peran("perangkat", kunci, "Peran ini belum dikenal layar");

export const peranAdministrator = (roles: readonly string[]): boolean => roles.some((r) => SUPERUSER_ROLE_KEYS.includes(r));

const SARAN: Readonly<Record<string, UserRole>> = {
  Dokter: "Dokter",
  "Dokter Gigi": "Dokter",
  "Dokter Spesialis": "Dokter",
  Perawat: "Perawat",
  Bidan: "Perawat",
  Apoteker: "Apoteker",
  "Tenaga Teknis Kefarmasian": "Apoteker",
  "Ahli Teknologi Lab Medik": "Analis",
  "Analis Laboratorium": "Analis",
  Radiografer: "Radiografer",
};

const SARAN_SPESIALIS: Readonly<Record<string, UserRole>> = {
  "Radiologi (Sp.Rad)": "SpRad",
  "Patologi Klinik (Sp.PK)": "SpPK",
};

export const peranMenurutProfesi = (profesi: string | null, spesialistik: string | null): UserRole | null =>
  SARAN_SPESIALIS[spesialistik ?? ""] ?? SARAN[profesi ?? ""] ?? null;
