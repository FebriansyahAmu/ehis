import type { KonsultasiStatus } from "@/lib/schemas/konsultasi/konsultasi";

export const LABEL_STATUS: Record<KonsultasiStatus, string> = {
  Terkirim: "Menunggu diterima",
  Diterima: "Belum dijawab",
  Dijawab: "Sudah dijawab",
  Selesai: "Selesai",
  Ditolak: "Ditolak",
};

export const alamatKonsultasi = (id: string): string => `/ehis-care/konsultasi/${encodeURIComponent(id)}`;
