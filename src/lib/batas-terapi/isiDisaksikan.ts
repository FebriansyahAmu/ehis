import type { IsianKeputusan } from "./aturan";

export const isiDisaksikan = (k: IsianKeputusan): string =>
  JSON.stringify([
    k.status,
    k.dasar,
    k.alasan.trim(),
    k.waliNama.trim(),
    k.waliHubungan.trim(),
    k.informasi.toSorted(),
    k.perawatan.trim(),
    Object.entries(k.terapi).toSorted(([a], [b]) => a.localeCompare(b)),
    k.tim.toSorted(),
    k.konsultan.toSorted(),
    k.konsultasiPada,
  ]);
