import { teksTanggal } from "@/lib/antrean/apm/tiket";
import type { DisposisiInput } from "@/lib/schemas/disposisi/disposisi";

export function galatWaktuSelesai(
  waktu: string,
  diterima: string,
  disposisi?: DisposisiInput["jenis"] | null,
): string | null {
  if (disposisi === "Meninggal" || waktu >= diterima) return null;
  const [tanggal, jam] = diterima.split("T");
  return `Waktu selesai tidak boleh sebelum pasien diterima, ${teksTanggal(tanggal)} pukul ${jam.replace(":", ".")}`;
}
