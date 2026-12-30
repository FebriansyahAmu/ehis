import type { ReactNode } from "react";
import type { KelasRawat } from "./jenisRuangan";
import type { KeadaanBed } from "./okupansi";

export const SEMUA = "semua";

export interface PenghuniPeta {
  nama: string;
  noRm: string | null;
  ket: string | null;
  href: string | null;
  tanda?: ReactNode;
}

export interface BedPeta {
  id: string;
  kode: string;
  nama: string;
  state: KeadaanBed;
  penghuni: PenghuniPeta | null;
}

export interface RuanganPeta {
  id: string;
  nama: string;
  kode: string | null;
  kelas: KelasRawat;
  kelompok: string;
  bed: BedPeta[];
}

export interface SaringanPeta {
  cari: string;
  kelompok: string;
  status: KeadaanBed | typeof SEMUA;
}

export const mengandung = (cari: string, isi: readonly (string | null | undefined)[]): boolean => {
  const kata = cari.trim().toLowerCase();
  return kata === "" || isi.some((teks) => teks?.toLowerCase().includes(kata));
};

export const dalamKelompok = (ruangan: readonly RuanganPeta[], kelompok: string): RuanganPeta[] =>
  ruangan.filter((r) => kelompok === SEMUA || r.kelompok === kelompok);

export function saringPeta(ruangan: readonly RuanganPeta[], { cari, kelompok, status }: SaringanPeta): RuanganPeta[] {
  return dalamKelompok(ruangan, kelompok)
    .map((r) => ({
      ...r,
      bed: r.bed.filter(
        ({ kode, nama, state, penghuni }) =>
          (status === SEMUA || state === status) && mengandung(cari, [kode, nama, r.nama, penghuni?.nama, penghuni?.noRm]),
      ),
    }))
    .filter(({ bed }) => bed.length > 0);
}
