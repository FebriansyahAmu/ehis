import type { PatientMaster } from "@/lib/data";
import { jenisDraf, type Draf } from "@/lib/draf/simpananDraf";
import { dariHariIni } from "@/lib/draf/waktuDraf";
import type { BpjsData } from "../sep/sepTypes";
import type { PenjaminType } from "./penjaminConfig";
import { DRAF_SEP } from "./terbitSep/isianTerbitSep";

export interface DataNonBpjs {
  nama: string;
  polis: string;
  kpj: string;
}

export interface IsianPenjamin extends DataNonBpjs {
  jenis: PenjaminType;
  peserta: BpjsData | null;
}

export const DRAF_PENJAMIN = jenisDraf<IsianPenjamin>("penjamin", "Ubah penjamin");

export function dataTersimpan({ penjamin: { tipe, nama, noPolis = "" } }: PatientMaster): DataNonBpjs {
  if (tipe !== "Asuransi") return { nama: "", polis: "", kpj: "" };
  return /ketenagakerjaan|naker/i.test(nama)
    ? { nama: "", polis: "", kpj: noPolis }
    : { nama, polis: noPolis, kpj: "" };
}

export function dataBerubah({ jenis, nama, polis, kpj }: IsianPenjamin, tersimpan: DataNonBpjs): boolean {
  if (jenis === "asuransi") return nama.trim() !== tersimpan.nama || polis.trim() !== tersimpan.polis;
  return jenis === "bpjs-naker" && kpj.trim() !== tersimpan.kpj;
}

const pesertaHariIni = (draf: Draf<{ peserta: BpjsData | null }> | null): BpjsData | null =>
  draf && dariHariIni(draf.pada) ? draf.isi.peserta : null;

export function bukaPenjamin(kunjunganId: string, awal: IsianPenjamin): { isian: IsianPenjamin; pada: number | null } {
  const penjamin = DRAF_PENJAMIN.baca(kunjunganId);
  const sep = DRAF_SEP.baca(kunjunganId);
  if (!penjamin && !sep) return { isian: awal, pada: null };
  const isian = penjamin?.isi ?? { ...awal, jenis: "bpjs-jkn" as const };
  const peserta = pesertaHariIni(penjamin) ?? pesertaHariIni(sep);
  return { isian: { ...isian, peserta }, pada: Math.max(penjamin?.pada ?? 0, sep?.pada ?? 0) };
}
