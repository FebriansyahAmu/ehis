import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { Jawaban } from "./jawaban";
import { sejakMasuk, type SaatMasuk } from "./masuk";

interface Dinilai {
  arah: string;
  jawaban: string | null;
  mutasiId: string | null;
  jenisRuangan: string;
  memenuhi: boolean | null;
  createdAt: Date;
}

export interface PenilaianBerlaku<T> {
  semua: T[];
  masuk: T | null;
  keluar: T | null;
}

export function penilaianBerlaku<T extends Dinilai>(terbaruDulu: readonly T[], saatMasuk: SaatMasuk, jenis: JenisIntensif): PenilaianBerlaku<T> {
  const semua = terbaruDulu.filter((p) => p.jenisRuangan === jenis
    && sejakMasuk(saatMasuk, { pada: p.createdAt, jawaban: p.jawaban as Jawaban | null, mutasiId: p.mutasiId }));
  const masuk = semua.find((p) => p.arah === "Masuk" && p.memenuhi !== null) ?? null;
  const keluar = semua.find((p) => p.arah === "Keluar") ?? null;
  return { semua, masuk, keluar: keluar && masuk && masuk.createdAt >= keluar.createdAt ? null : keluar };
}
