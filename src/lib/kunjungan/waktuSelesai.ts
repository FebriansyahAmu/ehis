import { teksTanggal } from "@/lib/antrean/apm/tiket";
import type { DisposisiInput } from "@/lib/schemas/disposisi/disposisi";

interface BatasWaktu {
  diterima: string;
  kini: string;
  disposisi?: DisposisiInput["jenis"] | null;
}

export function galatWaktuSelesai(waktu: string, { diterima, kini, disposisi }: BatasWaktu): string | null {
  if (waktu > kini) return "Waktu selesai tidak boleh sesudah jam sekarang";
  if (disposisi === "Meninggal" || waktu >= diterima) return null;
  const [tanggal, jam] = diterima.split("T");
  return `Waktu selesai tidak boleh sebelum pasien diterima, ${teksTanggal(tanggal)} pukul ${jam.replace(":", ".")}`;
}
