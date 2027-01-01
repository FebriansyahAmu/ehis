// Label, warna, dan format waktu halaman Jejak Akses rekam medis.

import type { AksesJalur } from "@/lib/api/audit/aksesRekamMedis";
import { LABEL_AREA } from "@/lib/kunjungan/areaRawat";
import { localYmd } from "@/lib/time/localTime";

/** Jalur hak akses — teks + warna (bukan warna saja). Teks ≥ 4.5:1 di latar tint. */
export const JALUR_CFG: Record<AksesJalur, { label: string; hint: string; className: string }> = {
  unit: {
    label: "Unit kerja",
    hint: "Pasien berada di unit kerja pegawai",
    className: "bg-slate-100 text-slate-700",
  },
  penunjang: {
    label: "Penunjang",
    hint: "Petugas Lab/Rad/Farmasi membuka order lintas unit",
    className: "bg-sky-50 text-sky-800",
  },
  global: {
    label: "Hak global",
    hint: "Dibuka lewat hak superuser/role global, di luar unit kerja — perlu ditinjau",
    className: "bg-amber-50 text-amber-800",
  },
  audit: {
    label: "Membuka log",
    hint: "Membuka halaman Jejak Akses untuk pasien ini",
    className: "bg-teal-50 text-teal-800",
  },
};

export const UNIT_LABEL: Record<string, string> = LABEL_AREA;

const fmtTanggalJam = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const fmtJam = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });

export const formatWaktu = (iso: string) => fmtTanggalJam.format(new Date(iso));
export const formatJam = (iso: string) => fmtJam.format(new Date(iso));

export function tanggalLalu(hari: number): string {
  return localYmd(new Date(Date.now() - hari * 24 * 60 * 60 * 1000));
}
