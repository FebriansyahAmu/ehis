// Zod + DTO — Tanggal pulang SEP rawat inap (V-Claim SEP/2.0/updtglplg).
// Tanggal pulang & status pulang TIDAK diterima dari klien: diturunkan server dari kunjungan
// (selesaiAt) dan disposisi terakhir agar SEP selalu sama dengan rekam medis. Klien hanya mengisi
// data yang memang tidak ada di EHIS: No. surat meninggal, tanggal meninggal (koreksi), No. LP manual.

import { z } from "zod";
import type { StatusPulangKode, TahapPulang } from "@/lib/sep/pulangSep";

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD");

export const UpdateTglPulangInput = z.object({
  /** Versi SEP yang dilihat petugas (penjaga konflik). */
  version: z.number().int().min(0),
  noSuratMeninggal: z.string().trim().max(40).default(""),
  tglMeninggal: z.union([TGL, z.literal("")]).default(""),
  noLpManual: z.string().trim().max(40).default(""),
});
export type UpdateTglPulangInput = z.infer<typeof UpdateTglPulangInput>;

export interface PulangSepDTO {
  kunjungan: {
    id: string;
    status: string;
    /** ISO tanggal keluar efektif · null bila belum selesai. */
    selesaiAt: string | null;
    /** ISO selesai pertama (jejak audit). */
    selesaiPertamaAt: string | null;
    /** YYYY-MM-DD (zona RS) dari selesaiAt. */
    tglKeluar: string | null;
  };
  disposisi: {
    jenis: string;
    waktuKeluar: string;
    dokter: string;
    diagnosaKeluar: string[];
  } | null;
  peserta: {
    nama: string;
    noRm: string;
    kelamin: "L" | "P";
    tglLahir: string | null; // YYYY-MM-DD
    noKartu: string | null;
  };
  bpjs: boolean;
  sep: {
    noSep: string;
    tglSep: string;
    jnsPelayanan: string;
    terbit: boolean;
    diagAwal: string | null;
    kll: boolean;
    noLp: string | null;
    tglPulang: string | null;
    statusPulang: StatusPulangKode | null;
    noSuratMeninggal: string | null;
    tglMeninggal: string | null;
    noLpManual: string | null;
    tglPulangAt: string | null;
    tglPulangOleh: string | null;
    /** Galat kiriman otomatis terakhir (saat kunjungan diselesaikan); null = terkirim / belum dicoba. */
    tglPulangGalat: string | null;
    version: number;
  } | null;
  /** Nilai yang dikirim ke V-Claim (otomatis saat kunjungan diselesaikan). */
  saran: {
    tglPulang: string | null;
    statusPulang: StatusPulangKode | null;
    tglMeninggal: string | null;
    noSuratMeninggal: string | null;
  };
  tahap: TahapPulang;
  /** Pesan untuk tahap selain "siap". */
  alasan: string | null;
  /** YYYY-MM-DD hari ini (zona RS) — batas bawah tanggal kontrol. */
  hariIni: string;
}
