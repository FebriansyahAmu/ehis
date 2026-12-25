export interface KeadaanKunjungan {
  status: string;
  lockedAt: Date | null;
}

export interface KelonggaranTulis {
  saatTerkunci?: boolean;
  sebelumDiterima?: boolean;
}

const BELUM_DITERIMA: readonly string[] = ["Registered", "Queued"];

export function alasanTolakTulis(
  { status, lockedAt }: KeadaanKunjungan,
  { saatTerkunci = false, sebelumDiterima = false }: KelonggaranTulis = {},
): string | null {
  if (status === "Cancelled") return "Kunjungan ini sudah dibatalkan, jadi rekam medisnya tidak bisa diubah.";
  if (lockedAt && !saatTerkunci) {
    return "Rekam medis terkunci — kunjungan sudah diselesaikan. Batalkan penyelesaian untuk mengubah.";
  }
  if (BELUM_DITERIMA.includes(status) && !sebelumDiterima) {
    return "Pasien ini belum diterima di unit, jadi rekam medisnya belum bisa diisi.";
  }
  return null;
}
