import { mengandung } from "@/lib/ruangan/petaBed";
import type { PasienIntensifDTO, RuanganIntensifDTO } from "@/lib/schemas/intensif/papan";

export interface PenghuniIntensif {
  pasien: PasienIntensifDTO;
  bed: string | null;
  ruangan: Pick<RuanganIntensifDTO, "id" | "nama" | "jenis">;
}

const COCOK = {
  terlambat: (p: PasienIntensifDTO) => p.pantauan.lewatMenit > 0,
  ventilator: (p: PasienIntensifDTO) => p.ventilator !== null,
  keluar: (p: PasienIntensifDTO) => p.pindahKe !== null || p.siapKeluarMenit !== null,
};

export type SaringanIntensif = keyof typeof COCOK;
export const SARINGAN_INTENSIF = Object.keys(COCOK) as SaringanIntensif[];

type Banding = (a: PenghuniIntensif, b: PenghuniIntensif) => number;

const BANDING = {
  terlambat: (a, b) => b.pasien.pantauan.lewatMenit - a.pasien.pantauan.lewatMenit,
  bed: () => 0,
  lama: (a, b) => b.pasien.hariKe - a.pasien.hariKe,
  nama: (a, b) => a.pasien.nama.localeCompare(b.pasien.nama, "id"),
} satisfies Record<string, Banding>;

export type UrutIntensif = keyof typeof BANDING;

export interface PilihanPasien {
  saringan: SaringanIntensif | null;
  ruanganId: string | null;
  cari: string;
  urut: UrutIntensif;
}

export function daftarPenghuni(ruangan: readonly RuanganIntensifDTO[]): PenghuniIntensif[] {
  return ruangan.flatMap(({ id, nama, jenis, bed, tanpaBed }) => {
    const letak = { id, nama, jenis };
    return [
      ...bed.flatMap((b) => (b.pasien ? { pasien: b.pasien, bed: b.nama, ruangan: letak } : [])),
      ...tanpaBed.map((pasien) => ({ pasien, bed: null, ruangan: letak })),
    ];
  });
}

export function hitungPasien(penghuni: readonly PenghuniIntensif[]): Record<SaringanIntensif, number> {
  const cacah = (saringan: SaringanIntensif) => penghuni.filter(({ pasien }) => COCOK[saringan](pasien)).length;
  return { terlambat: cacah("terlambat"), ventilator: cacah("ventilator"), keluar: cacah("keluar") };
}

export const diRuangan = (penghuni: readonly PenghuniIntensif[], ruanganId: string | null): PenghuniIntensif[] =>
  penghuni.filter(({ ruangan }) => ruanganId === null || ruangan.id === ruanganId);

export function pilihPasien(penghuni: readonly PenghuniIntensif[], { saringan, ruanganId, cari, urut }: PilihanPasien): PenghuniIntensif[] {
  return diRuangan(penghuni, ruanganId)
    .filter(({ pasien }) => saringan === null || COCOK[saringan](pasien))
    .filter(({ pasien, bed, ruangan }) => mengandung(cari, [pasien.nama, pasien.noRm, pasien.dpjpNama, bed, ruangan.nama]))
    .sort(BANDING[urut]);
}
