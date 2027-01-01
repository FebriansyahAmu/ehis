import { jedaPantauMenit } from "@/lib/intensif/pantauan";
import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";

export const JEDA_RENCANA = [15, 30, 60, 120, 240] as const;
export type JedaRencana = (typeof JEDA_RENCANA)[number];

export type AsalJeda = "Ruangan" | "Dokter" | "Perawat";

export interface JedaDitetapkan {
  jedaMenit: number | null;
  jedaPerawatMenit: number | null;
}

export const jedaDokterMenit = (jenis: JenisIntensif, rencana: JedaDitetapkan | null): number => rencana?.jedaMenit ?? jedaPantauMenit(jenis);

export function jedaBerlaku(jenis: JenisIntensif, rencana: JedaDitetapkan | null): { jedaMenit: number; asal: AsalJeda } {
  const jedaMenit = jedaDokterMenit(jenis, rencana);
  const dipercepat = rencana?.jedaPerawatMenit ?? jedaMenit;
  if (dipercepat < jedaMenit) return { jedaMenit: dipercepat, asal: "Perawat" };
  return { jedaMenit, asal: rencana?.jedaMenit == null ? "Ruangan" : "Dokter" };
}

export const jedaLebihSering = (jedaMenit: number): JedaRencana[] => JEDA_RENCANA.filter((menit) => menit < jedaMenit);

export const tulisJeda = (menit: number): string => (menit % 60 === 0 ? `${menit / 60} jam` : `${menit} menit`);
