const TOLERANSI_JAM_PERANGKAT_MS = 5 * 60_000;
const SEBELUM_TERDAFTAR_MS = 2 * 3_600_000;

export function galatWaktuPoct(waktu: Date, { kini, tiba }: { kini: Date; tiba: Date }): string | null {
  if (waktu.getTime() > kini.getTime() + TOLERANSI_JAM_PERANGKAT_MS) return "Waktu pemeriksaan belum terjadi";
  if (waktu.getTime() < tiba.getTime() - SEBELUM_TERDAFTAR_MS) return "Waktu pemeriksaan sebelum pasien datang di kunjungan ini";
  return null;
}
