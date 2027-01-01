import { z } from "zod";
import type { Aksi, AlasanTinjau } from "@/lib/batas-terapi/berlaku";
import { DASAR, KODE_INFORMASI, type Dasar, type KodeInformasi } from "@/lib/batas-terapi/dasar";
import type { IzinUbah } from "@/lib/batas-terapi/izin";
import { STATUS_RESUSITASI, type StatusResusitasi } from "@/lib/batas-terapi/status";
import { KEPUTUSAN_TERAPI, KODE_TERAPI, type TerapiDibatasi } from "@/lib/batas-terapi/terapi";
import type { KebijakanBatasTerapiDTO } from "@/lib/schemas/master/kebijakanBatasTerapi";
import { BuktiPetugas, KonfirmasiPetugasInput } from "@/lib/schemas/petugas/petugasPilihan";

export const MAKS_URAIAN = 2000;
export const MAKS_PENDEK = 120;
export const MAKS_DOKTER = 10;

const teks = (maks: number) => z.string().trim().max(maks, `Paling banyak ${maks} huruf`);

export const BatasTerapiParam = z.object({ id: z.uuid() });

const Tetapkan = z.strictObject({
  aksi: z.literal("Tetapkan"),
  menggantikan: z.uuid().nullable(),
  status: z.enum(STATUS_RESUSITASI, { error: "Pilih status resusitasinya" }),
  dasar: z.enum(DASAR).nullable(),
  alasan: teks(MAKS_URAIAN),
  waliNama: teks(MAKS_PENDEK),
  waliHubungan: teks(MAKS_PENDEK),
  waliKontak: teks(MAKS_PENDEK),
  informasi: z.array(z.enum(KODE_INFORMASI)).max(KODE_INFORMASI.length),
  perawatan: teks(MAKS_URAIAN),
  terapi: z.partialRecord(z.enum(KODE_TERAPI), z.enum(KEPUTUSAN_TERAPI)),
  tim: z.array(z.uuid()).max(MAKS_DOKTER),
  konsultan: z.array(z.uuid()).max(MAKS_DOKTER),
  konsultasiPada: z.iso.date("Tanggal konsultasi tidak terbaca").nullable(),
  catatan: teks(MAKS_URAIAN),
  buktiSaksi: BuktiPetugas.nullable(),
});
export type TetapkanInput = z.infer<typeof Tetapkan>;

const Tinjau = z.strictObject({ aksi: z.literal("Tinjau"), menggantikan: z.uuid(), catatan: teks(MAKS_URAIAN) });
export type TinjauInput = z.infer<typeof Tinjau>;

const Cabut = z.strictObject({ aksi: z.literal("Cabut"), menggantikan: z.uuid(), alasan: teks(MAKS_URAIAN).min(1, "Tulis alasannya") });
export type CabutInput = z.infer<typeof Cabut>;

export const PutuskanBatasInput = z.discriminatedUnion("aksi", [Tetapkan, Tinjau, Cabut]);
export type PutuskanBatasInput = z.infer<typeof PutuskanBatasInput>;

export const KonfirmasiSaksiInput = KonfirmasiPetugasInput.extend({ keputusan: Tetapkan });
export type KonfirmasiSaksiInput = z.infer<typeof KonfirmasiSaksiInput>;

export interface DokterTercatat {
  pegawaiId: string;
  nama: string;
}

export interface RingkasResusitasiDTO {
  status: StatusResusitasi | null;
  tinjau: AlasanTinjau | null;
  terapi: string[];
  pada: string | null;
  dokter: string | null;
  sebelumnya: { status: StatusResusitasi; pada: string; perawatanIni: boolean } | null;
}

export interface KeputusanBatasDTO {
  id: string;
  aksi: Aksi;
  status: StatusResusitasi;
  dasar: Dasar | null;
  alasan: string | null;
  waliNama: string | null;
  waliHubungan: string | null;
  waliKontak: string | null;
  informasi: KodeInformasi[];
  perawatan: string | null;
  terapi: TerapiDibatasi;
  tim: DokterTercatat[];
  konsultan: DokterTercatat[];
  konsultasiPada: string | null;
  nomorSk: string | null;
  saksi: string | null;
  catatan: string | null;
  isianLama: { label: string; isi: string }[];
  tempat: string;
  perawatanIni: boolean;
  dokter: string | null;
  petugas: string;
  pada: string;
}

export interface BatasTerapiDTO {
  ringkas: RingkasResusitasiDTO;
  berlaku: KeputusanBatasDTO | null;
  sebelumnya: KeputusanBatasDTO | null;
  riwayat: KeputusanBatasDTO[];
  kebijakan: KebijakanBatasTerapiDTO | null;
  izin: IzinUbah;
  dokterSendiri: DokterTercatat | null;
  bisaMencabut: boolean;
}
