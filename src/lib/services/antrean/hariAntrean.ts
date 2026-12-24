import { teksTanggal } from "@/lib/antrean/apm/tiket";
import { hariIni, kunciTanggal } from "@/lib/antrean/aturan/tanggal";
import { Errors } from "@/lib/errors/appError";

interface AntreanBertanggal {
  tanggal: Date;
}

export function pastikanHarinya(
  { tanggal }: AntreanBertanggal,
  kini: Date,
  kegiatan: string,
  sebutan = "Antrean ini",
): void {
  const hari = kunciTanggal(tanggal);
  if (hari === hariIni(kini)) return;
  throw Errors.forbiddenState(`${sebutan} untuk ${teksTanggal(hari)}. ${kegiatan} hanya bisa pada hari pemeriksaan`);
}

export function pastikanHarinyaTiba({ tanggal }: AntreanBertanggal, kini: Date): void {
  const hari = kunciTanggal(tanggal);
  if (hari <= hariIni(kini)) return;
  throw Errors.forbiddenState(`Pasien ini dijadwalkan ${teksTanggal(hari)}. Tidak hadir baru bisa ditandai pada harinya`);
}
