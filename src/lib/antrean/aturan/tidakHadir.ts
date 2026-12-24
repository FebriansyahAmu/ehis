import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";

const ALASAN: Partial<Record<StatusAntrean, string>> = {
  Booked: "Pasien tidak datang pada hari pemeriksaan",
  DipanggilAdmisi: "Pasien tidak datang saat dipanggil di loket admisi",
};
const TIDAK_DISELESAIKAN = "Pendaftaran di loket admisi tidak diselesaikan";

export const alasanTidakHadir = (status: StatusAntrean): string => ALASAN[status] ?? TIDAK_DISELESAIKAN;
