import { diputuskanPasien, KODE_INFORMASI, type Dasar, type KodeInformasi } from "./dasar";
import { tanpaResusitasi, type StatusResusitasi } from "./status";
import type { TerapiDibatasi } from "./terapi";

export interface IsianKeputusan {
  status: StatusResusitasi | null;
  dasar: Dasar | null;
  alasan: string;
  waliNama: string;
  waliHubungan: string;
  informasi: readonly KodeInformasi[];
  perawatan: string;
  terapi: TerapiDibatasi;
  tim: readonly string[];
  konsultan: readonly string[];
  konsultasiPada: string | null;
}

export interface KonteksKeputusan {
  hariIni: string;
  kebijakanAda: boolean;
  pemutusId: string | null;
}

type Salah = Record<string, string>;

const wajib = (isi: string, medan: string, pesan: string): Salah => (isi.trim() ? {} : { [medan]: pesan });

export const membatasiTerapi = (terapi: TerapiDibatasi): boolean => Object.keys(terapi).length > 0;

export const perluTim = ({ dasar, terapi }: Pick<IsianKeputusan, "dasar" | "terapi">): boolean =>
  dasar !== null && !diputuskanPasien(dasar) && membatasiTerapi(terapi);

function periksaWali({ dasar, waliNama, waliHubungan }: IsianKeputusan): Salah {
  if (dasar === null || diputuskanPasien(dasar)) return {};
  return {
    ...wajib(waliNama, "waliNama", "Isi nama keluarga atau walinya"),
    ...wajib(waliHubungan, "waliHubungan", "Isi hubungannya dengan pasien"),
  };
}

function periksaTim({ tim, konsultan }: IsianKeputusan, wajibTim: boolean, pemutusId: string | null): Salah {
  const merawat = new Set([pemutusId, ...tim]);
  return {
    ...(wajibTim && tim.every((id) => id === pemutusId) && { tim: "Pilih dokter lain yang ikut memutuskan" }),
    ...(wajibTim && konsultan.length === 0 && { konsultan: "Pilih dokter tim konsultasinya" }),
    ...(konsultan.some((id) => merawat.has(id)) && { konsultan: "Tim konsultasi harus dokter di luar tim yang merawat" }),
  };
}

function periksaTanggal({ konsultan, konsultasiPada }: IsianKeputusan, wajibTim: boolean, hariIni: string): Salah {
  if (!konsultasiPada) return wajibTim || konsultan.length > 0 ? { konsultasiPada: "Isi tanggal konsultasinya" } : {};
  if (konsultasiPada > hariIni) return { konsultasiPada: "Tanggal konsultasi tidak boleh sesudah hari ini" };
  return konsultan.length > 0 ? {} : { konsultan: "Pilih dokter tim konsultasinya" };
}

export function periksaKeputusan(isian: IsianKeputusan, { hariIni, kebijakanAda, pemutusId }: KonteksKeputusan): Salah {
  const { status, dasar, alasan, informasi, perawatan, terapi } = isian;
  if (status === null) return { status: "Pilih status resusitasinya" };
  if (!tanpaResusitasi(status)) return {};
  const wajibTim = perluTim(isian);
  return {
    ...(dasar === null && { dasar: "Pilih dasar keputusannya" }),
    ...wajib(alasan, "alasan", "Tulis dasar medisnya"),
    ...periksaWali(isian),
    ...(KODE_INFORMASI.some((kode) => !informasi.includes(kode)) && { informasi: "Semua hal ini wajib sudah dijelaskan" }),
    ...(status === "Kenyamanan" && wajib(perawatan, "perawatan", "Tulis perawatan yang tetap diberikan")),
    ...(membatasiTerapi(terapi) && !kebijakanAda && { terapi: "Keputusan Direktur tentang batas terapi belum diisi di Profil RS" }),
    ...periksaTanggal(isian, wajibTim, hariIni),
    ...periksaTim(isian, wajibTim, pemutusId),
  };
}

export const konsultasiBelum = ({ status, dasar, konsultan }: {
  status: StatusResusitasi; dasar: Dasar | null; konsultan: readonly unknown[];
}): boolean => tanpaResusitasi(status) && dasar !== null && !diputuskanPasien(dasar) && konsultan.length === 0;
