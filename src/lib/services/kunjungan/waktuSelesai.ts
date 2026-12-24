import { hariIni, jamKini } from "@/lib/antrean/aturan/tanggal";
import { Errors } from "@/lib/errors/appError";
import { galatWaktuSelesai } from "@/lib/kunjungan/waktuSelesai";
import type { DisposisiInput } from "@/lib/schemas/disposisi/disposisi";
import { parseClientDateTime } from "@/lib/time/rsTime";

const kunciMenit = (waktu: Date) => `${hariIni(waktu)}T${jamKini(waktu)}`;

export function bacaWaktuSelesai(
  isian: string | undefined,
  diterima: Date | null,
  disposisi?: DisposisiInput["jenis"],
): Date | undefined {
  if (!isian) return undefined;
  const waktu = parseClientDateTime(isian);
  if (!waktu) throw Errors.validation("Waktu selesai tidak valid");
  const galat = diterima && galatWaktuSelesai(kunciMenit(waktu), kunciMenit(diterima), disposisi);
  if (galat) throw Errors.validation(galat);
  return waktu;
}

export const palingAwalDiterima = (waktu: Date, diterima: Date | null): Date =>
  diterima && waktu < diterima ? diterima : waktu;
