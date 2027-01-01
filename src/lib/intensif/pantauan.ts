import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import { jatuhTempo, type JatuhTempo } from "@/lib/vital/jadwal";

const JEDA_BAWAAN_MENIT = 60;
const JEDA_KHUSUS_MENIT: Partial<Record<JenisIntensif, number>> = { HCU: 120 };

export const jedaPantauMenit = (jenis: JenisIntensif): number => JEDA_KHUSUS_MENIT[jenis] ?? JEDA_BAWAAN_MENIT;

export function jadwalPantau({ jedaMenit, masukAt, terakhirAt, kini }: {
  jedaMenit: number;
  masukAt: Date;
  terakhirAt: Date | null;
  kini: Date;
}): JatuhTempo {
  const acuan = terakhirAt && terakhirAt > masukAt ? terakhirAt : masukAt;
  return jatuhTempo(acuan, jedaMenit, kini);
}
