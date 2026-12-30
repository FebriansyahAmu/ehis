import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";

const MENIT_MS = 60_000;
const JEDA_BAWAAN_MENIT = 60;
const JEDA_KHUSUS_MENIT: Partial<Record<JenisIntensif, number>> = { HCU: 120 };

export const jedaPantauMenit = (jenis: JenisIntensif): number => JEDA_KHUSUS_MENIT[jenis] ?? JEDA_BAWAAN_MENIT;

export interface JadwalPantau {
  jatuhTempoAt: Date;
  lewatMenit: number;
}

export function jadwalPantau({ jenis, masukAt, terakhirAt, kini }: {
  jenis: JenisIntensif;
  masukAt: Date;
  terakhirAt: Date | null;
  kini: Date;
}): JadwalPantau {
  const acuan = terakhirAt && terakhirAt > masukAt ? terakhirAt : masukAt;
  const jatuhTempoAt = new Date(acuan.getTime() + jedaPantauMenit(jenis) * MENIT_MS);
  return { jatuhTempoAt, lewatMenit: Math.max(0, Math.floor((kini.getTime() - jatuhTempoAt.getTime()) / MENIT_MS)) };
}

export function tekananRataRata(sistolik: number, diastolik: number): number | null {
  if (sistolik <= 0 || diastolik <= 0) return null;
  return Math.round((sistolik + 2 * diastolik) / 3);
}
