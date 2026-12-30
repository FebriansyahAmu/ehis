import type { PasienIntensifDTO, RuanganIntensifDTO } from "@/lib/schemas/intensif/papan";

const COCOK = {
  ventilator: (p: PasienIntensifDTO) => p.ventilator !== null,
  terlambat: (p: PasienIntensifDTO) => p.pantauan.lewatMenit > 0,
  keluar: (p: PasienIntensifDTO) => p.pindahKe !== null,
};

export type SaringanIntensif = keyof typeof COCOK;
export const SARINGAN_INTENSIF = Object.keys(COCOK) as SaringanIntensif[];

export const pasienDi = ({ bed, tanpaBed }: RuanganIntensifDTO): PasienIntensifDTO[] => [...bed.flatMap(({ pasien }) => pasien ?? []), ...tanpaBed];

export interface HitunganBed {
  terisi: number;
  dipesan: number;
  total: number;
}

export function hitungBed(ruangan: readonly RuanganIntensifDTO[]): HitunganBed {
  const jumlah = Object.groupBy(ruangan.flatMap(({ bed }) => bed), ({ status }) => status);
  const [terisi, dipesan, kosong] = [jumlah.terisi, jumlah.dipesan, jumlah.kosong].map((bed) => bed?.length ?? 0);
  return { terisi, dipesan, total: terisi + dipesan + kosong };
}

export function hitungPasien(ruangan: readonly RuanganIntensifDTO[]): Record<SaringanIntensif, number> {
  const pasien = ruangan.flatMap(pasienDi);
  const cacah = (saringan: SaringanIntensif) => pasien.filter(COCOK[saringan]).length;
  return { ventilator: cacah("ventilator"), terlambat: cacah("terlambat"), keluar: cacah("keluar") };
}

export function saringRuangan(ruangan: readonly RuanganIntensifDTO[], saringan: SaringanIntensif | null): RuanganIntensifDTO[] {
  if (!saringan) return [...ruangan];
  const cocok = COCOK[saringan];
  return ruangan
    .map((r) => ({ ...r, bed: r.bed.filter(({ pasien }) => pasien !== null && cocok(pasien)), tanpaBed: r.tanpaBed.filter(cocok) }))
    .filter((r) => pasienDi(r).length > 0);
}
