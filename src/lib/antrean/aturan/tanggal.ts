import { rsDayKey, rsParts, rsStartOfDay } from "@/lib/time/rsTime";

export const tanggalDb = (kunci: string): Date => new Date(`${kunci}T00:00:00.000Z`);
export const kunciTanggal = (tanggal: Date): string => tanggal.toISOString().slice(0, 10);
export const hariIni = (kini: Date): string => rsDayKey(kini);
export const awalHari = (kini: Date): Date => rsStartOfDay(hariIni(kini)) ?? kini;
export const samaHari = (a: Date, b: Date): boolean => rsDayKey(a) === rsDayKey(b);

export function jamKini(kini: Date): string {
  const { hour, minute } = rsParts(kini);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
