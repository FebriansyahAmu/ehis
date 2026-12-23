import type { CaraBayar } from "@/lib/schemas/antrean/nilai";
import { parseClientDateTime } from "@/lib/time/rsTime";

const MENIT = 60_000;

export interface JamSlot {
  hari: number;
  jamMulai: string;
  jamSelesai: string;
}

export interface KuotaSlot {
  kuotaJkn: number;
  kuotaNonJkn: number;
}

export interface TerpakaiSlot {
  jkn: number;
  nonJkn: number;
}

export function hariKe(tanggal: string): number {
  return new Date(`${tanggal}T00:00:00Z`).getUTCDay() || 7;
}

export function slotBentrok<T extends JamSlot>(slots: readonly T[]): [T, T] | null {
  const urut = [...slots].sort((a, b) => a.hari - b.hari || a.jamMulai.localeCompare(b.jamMulai));
  const i = urut.findIndex((s, n) => n > 0 && urut[n - 1].hari === s.hari && s.jamMulai < urut[n - 1].jamSelesai);
  return i < 0 ? null : [urut[i - 1], urut[i]];
}

export const masihBuka = (slot: JamSlot, jamKini: string): boolean => slot.jamSelesai > jamKini;

export const slotTerdekat = <T extends { slot: JamSlot }>(urut: readonly T[], jamKini: string): T | undefined =>
  urut.find(({ slot }) => masihBuka(slot, jamKini)) ?? urut.at(-1);

export function sisaKuota(slot: KuotaSlot, terpakai: TerpakaiSlot): TerpakaiSlot {
  return {
    jkn: Math.max(0, slot.kuotaJkn - terpakai.jkn),
    nonJkn: Math.max(0, slot.kuotaNonJkn - terpakai.nonJkn),
  };
}

export const sisaUntuk = (sisa: TerpakaiSlot, caraBayar: CaraBayar): number =>
  caraBayar === "BPJS" ? sisa.jkn : sisa.nonJkn;

export function estimasiDilayani(
  tanggal: string,
  slot: JamSlot & { menitPerPasien: number },
  sebelumnya: number,
  kini: Date,
): Date {
  const mulai = parseClientDateTime(`${tanggal}T${slot.jamMulai}`) ?? kini;
  return new Date(Math.max(mulai.getTime() + sebelumnya * slot.menitPerPasien * MENIT, kini.getTime()));
}
