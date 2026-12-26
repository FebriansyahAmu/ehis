import { hariIni, jamKini } from "@/lib/antrean/aturan/tanggal";
import { Errors } from "@/lib/errors/appError";
import { galatWaktuSelesai } from "@/lib/kunjungan/waktuSelesai";
import type { DisposisiInput } from "@/lib/schemas/disposisi/disposisi";
import { parseClientDateTime } from "@/lib/time/rsTime";

const kunciMenit = (waktu: Date) => `${hariIni(waktu)}T${jamKini(waktu)}`;

const SELISIH_JAM_PERANGKAT_MS = 5 * 60_000;

interface Batas {
  diterima: Date | null;
  kini: Date;
  disposisi?: DisposisiInput["jenis"];
}

export function bacaWaktuSelesai(isian: string | undefined, { diterima, kini, disposisi }: Batas): Date | undefined {
  if (!isian) return undefined;
  const waktu = parseClientDateTime(isian);
  if (!waktu) throw Errors.validation("Waktu selesai tidak valid");
  const galat = galatWaktuSelesai(kunciMenit(waktu), {
    diterima: diterima ? kunciMenit(diterima) : "",
    kini: kunciMenit(new Date(kini.getTime() + SELISIH_JAM_PERANGKAT_MS)),
    disposisi,
  });
  if (galat) throw Errors.validation(galat);
  return waktu > kini ? kini : waktu;
}

export const palingAwalDiterima = (waktu: Date, diterima: Date | null): Date =>
  diterima && waktu < diterima ? diterima : waktu;
