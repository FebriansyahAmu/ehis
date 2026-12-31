export const URUTAN_KEADAAN_BED = ["occupied", "reserved", "available", "inactive"] as const;
export type KeadaanBed = (typeof URUTAN_KEADAAN_BED)[number];

export interface HitunganBed extends Record<KeadaanBed, number> {
  total: number;
  active: number;
  bor: number;
}

export function hitungBed(beds: readonly { state: KeadaanBed }[]): HitunganBed {
  const jumlah: Record<KeadaanBed, number> = { occupied: 0, reserved: 0, available: 0, inactive: 0 };
  for (const { state } of beds) jumlah[state] += 1;
  const active = beds.length - jumlah.inactive;
  return { ...jumlah, total: beds.length, active, bor: active === 0 ? 0 : Math.round((jumlah.occupied / active) * 100) };
}

export const komposisiBed = (hitungan: HitunganBed): { state: KeadaanBed; n: number }[] =>
  URUTAN_KEADAAN_BED.map((state) => ({ state, n: hitungan[state] })).filter(({ n }) => n > 0);
