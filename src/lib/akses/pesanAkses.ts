import type { AksesPasienDTO } from "@/lib/schemas/akses/akses";
import { HALAMAN_AREA } from "@/lib/kunjungan/alamatRekam";
import type { KeadaanAkses } from "./hakAkses";
import type { AksesDitolak } from "./penolakan";

export type KeadaanBilah = KeadaanAkses | "ditutup";
export type KeadaanTerbatas = Exclude<KeadaanBilah, "penuh">;

export interface PesanAkses {
  keadaan: KeadaanTerbatas;
  judul: string;
  isi: string;
}

export type KetBilah = Omit<AksesPasienDTO, "keadaan"> & { keadaan: KeadaanBilah };
type KetAkses = Pick<KetBilah, "keadaan" | "area" | "bisaDarurat">;

export const aksesDitutup = (ditolak: AksesDitolak): KetBilah => ({ ...ditolak, keadaan: "ditutup", sampai: null, susulan: [] });

export function pesanAkses({ keadaan, area, bisaDarurat }: KetAkses, batas: string): PesanAkses | null {
  const { label } = HALAMAN_AREA[area];
  const tempat = `Pasien ${bisaDarurat ? "dirawat" : "terakhir dirawat"} di ${label}`;
  switch (keadaan) {
    case "penuh":
      return null;
    case "susulan":
      return { keadaan, judul: "Catatan susulan", isi: `Pasien sudah pindah ke ${label}. Catatan Anda bisa dilengkapi sampai ${batas}, dan ditandai susulan.` };
    case "darurat":
      return { keadaan, judul: "Akses darurat", isi: `Berlaku sampai ${batas}. Yang Anda buka dan tulis tercatat.` };
    case "dicatat":
      return { keadaan, judul: "Di luar bagian Anda", isi: `${tempat}. Anda masih bisa menulis, dan aksesnya tercatat.` };
    case "ditutup":
      return { keadaan, judul: "Akses Anda sudah berakhir", isi: `${tempat}, di luar bagian Anda. Isian yang sudah diketik tetap ada, tapi belum bisa disimpan.` };
    case "baca":
      return { keadaan, judul: "Hanya baca", isi: `${tempat}, jadi rekam medisnya tidak bisa Anda ubah. Isian yang sudah diketik tetap ada.` };
  }
}
