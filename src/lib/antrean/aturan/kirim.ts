import type { CaraBayar, KirimTask, SumberAntrean } from "@/lib/schemas/antrean/nilai";

export const MAKS_PERCOBAAN = 8;
const INTERVAL_BAWAAN_MS = 30_000;
const INTERVAL_TERCEPAT_MS = 10_000;
const MENIT = 60_000;
const JEDA_TERLAMA_MS = 30 * MENIT;

export interface KeadaanLapor {
  sumber: SumberAntrean;
  caraBayar: CaraBayar;
  didaftarkanAt: Date | null;
  poli: { kodeBpjs: string | null } | null;
  dokterId: string | null;
  tasks: readonly { kirim: string }[];
}

export const wajibDilaporkan = ({ poli, caraBayar }: Pick<KeadaanLapor, "poli" | "caraBayar">): boolean =>
  poli?.kodeBpjs !== null || caraBayar === "BPJS";

function kesiapanLapor(a: KeadaanLapor): "siap" | "belumLengkap" | "tidakDilaporkan" {
  if (!wajibDilaporkan(a)) return "tidakDilaporkan";
  return a.poli !== null && a.dokterId !== null ? "siap" : "belumLengkap";
}

export function dikenalBpjs(a: KeadaanLapor): boolean {
  if (a.sumber === "MJKN" || a.didaftarkanAt !== null) return true;
  return a.tasks.some((t) => t.kirim === "diproses" || t.kirim === "terkirim");
}

export function kirimAwal(a: KeadaanLapor, gugur: boolean): KirimTask {
  if (dikenalBpjs(a)) return "menunggu";
  const kesiapan = kesiapanLapor(a);
  if (gugur || kesiapan === "tidakDilaporkan") return "dilewati";
  return kesiapan === "siap" ? "menunggu" : "tertahan";
}

export function jedaUlangMs(percobaan: number): number {
  return Math.min(JEDA_TERLAMA_MS, MENIT * 2 ** Math.max(0, percobaan - 1));
}

export interface SesudahGagal {
  kirim: "menunggu" | "gagal";
  percobaan: number;
  jadwalAt: Date;
}

export function sesudahGagal(percobaanSebelum: number, bisaDiulang: boolean, kini: Date): SesudahGagal {
  const percobaan = percobaanSebelum + 1;
  const ulang = bisaDiulang && percobaan < MAKS_PERCOBAAN;
  return {
    kirim: ulang ? "menunggu" : "gagal",
    percobaan,
    jadwalAt: ulang ? new Date(kini.getTime() + jedaUlangMs(percobaan)) : kini,
  };
}

export function intervalKirimMs(teks: string | undefined): number {
  if (teks === undefined || teks.trim() === "") return INTERVAL_BAWAAN_MS;
  const nilai = Number(teks);
  return Number.isFinite(nilai) && nilai > 0 ? Math.max(INTERVAL_TERCEPAT_MS, nilai) : 0;
}
