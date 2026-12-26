// Zod + DTO — media kontras di Radiologi (tab Alergi Kontras): skrining, pemberian, reaksi. Aturan klinis
// lintas-isian (dokter wajib, alasan zat, jenis & derajat dari gejala) ditegakkan Service lewat
// lib/radiologi/kontras, sama dengan yang dipakai layar.

import { z } from "zod";
import { GINJAL, HAMIL, KEPUTUSAN, TRI, type IsianSkrining, type Keputusan, type Rekomendasi, type Tingkat } from "@/lib/radiologi/kontras/aturanKontras";
import {
  AWITAN, DERAJAT, GEJALA, GOLONGAN, JENIS_REAKSI, LUARAN, PENANGANAN, PENCEGAHAN, REGIMEN, RUTE, ZAT,
  type Awitan, type Derajat, type Golongan, type JenisReaksi, type Luaran, type Pencegahan, type Regimen, type Rute,
} from "@/lib/radiologi/kontras/katalogKontras";

const opsi = (maks: number) => z.string().trim().max(maks).optional().transform((v) => (v ? v : undefined));
const waktu = z.string().trim().min(1, "Waktu wajib diisi").max(40);
const KODE_ZAT = new Set(ZAT.map((x) => x.kode));
const KODE_GEJALA = new Set(GEJALA.map((x) => x.kode));
const zat = z.string().refine((v) => KODE_ZAT.has(v), "Zat kontras tidak dikenal");
const unik = <T,>(xs: T[]): T[] => [...new Set(xs)];

export const SkriningKontrasInput = z.object({
  isian: z.object({
    golongan: z.enum(GOLONGAN),
    riwayatReaksi: z.enum(TRI),
    asma: z.enum(TRI).nullable(),
    penyekatBeta: z.enum(TRI).nullable(),
    ginjal: z.enum(GINJAL).nullable(),
    metformin: z.enum(TRI).nullable(),
    tiroid: z.enum(TRI).nullable(),
    hamil: z.enum(HAMIL).nullable(),
    kreatinin: z.number().positive().max(40, "Kreatinin di luar rentang wajar (mg/dL)").nullable(),
    kreatininTanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid").nullable(),
    kreatininSumber: z.enum(["lab", "luar"]).nullable(),
  }),
  keputusan: z.enum(KEPUTUSAN),
  pencegahan: z.array(z.enum(PENCEGAHAN)).default([]).transform(unik),
  regimen: z.enum(REGIMEN).optional(),
  alasan: opsi(500),
  dokterPegawaiId: z.string().uuid().optional(),
});
export type SkriningKontrasInput = z.infer<typeof SkriningKontrasInput>;
export type SkriningKontrasBody = z.input<typeof SkriningKontrasInput>;

export const PemberianKontrasInput = z.object({
  zat,
  konsentrasi: opsi(40),
  dosisMl: z.number().positive("Volume harus lebih dari 0").max(3000, "Volume di luar rentang wajar"),
  rute: z.enum(RUTE),
  noBatch: opsi(60),
  diberikanAt: waktu,
  alasanZat: opsi(300),
});
export type PemberianKontrasInput = z.infer<typeof PemberianKontrasInput>;
export type PemberianKontrasBody = z.input<typeof PemberianKontrasInput>;

const vital = (min: number, maks: number) => z.number().min(min).max(maks).nullable().default(null);
export const ReaksiKontrasInput = z.object({
  /** Terisi = kejadian setelah pemberian ini; kosong = riwayat dari pasien. */
  pemberianId: z.string().uuid().optional(),
  golongan: z.enum(GOLONGAN),
  zat: zat.nullable(),
  waktuRiwayat: opsi(60),
  mulaiAt: waktu.optional(),
  awitan: z.enum(AWITAN),
  gejala: z.array(z.string().refine((v) => KODE_GEJALA.has(v), "Gejala tidak dikenal")).transform(unik),
  /** Hanya dipakai bila gejalanya tidak diketahui; selain itu dihitung dari gejala. */
  jenis: z.enum(JENIS_REAKSI).optional(),
  derajat: z.enum(DERAJAT).optional(),
  penanganan: z.array(z.string().refine((v) => v in PENANGANAN, "Penanganan tidak dikenal")).default([]).transform(unik),
  vital: z.object({
    td: z.string().trim().regex(/^(\d{2,3}\/\d{2,3})?$/, "Tekanan darah: mis. 120/80").default(""),
    nadi: vital(0, 300), napas: vital(0, 100), spo2: vital(0, 100),
  }).optional(),
  luaran: z.enum(LUARAN),
  triptase: z.boolean().default(false),
  rujukAlergi: z.boolean().default(false),
  catatan: opsi(1000),
});
export type ReaksiKontrasInput = z.infer<typeof ReaksiKontrasInput>;
export type ReaksiKontrasBody = z.input<typeof ReaksiKontrasInput>;

export const HapusKontrasInput = z.object({ alasan: z.string().trim().min(5, "Alasan minimal 5 karakter").max(300) });
export type HapusKontrasInput = z.infer<typeof HapusKontrasInput>;
export const KontrasItemParam = z.object({ id: z.string().uuid("Order radiologi tidak valid"), itemId: z.string().uuid("Data kontras tidak valid") });

// ── DTO ─────────────────────────────────────────────────────────────────────

export interface SkriningKontrasDTO {
  id: string;
  isian: IsianSkrining;
  egfr: number | null;
  rekomendasi: Rekomendasi[];
  tingkat: Tingkat;
  keputusan: Keputusan;
  pencegahan: Pencegahan[];
  regimen: Regimen | null;
  alasan: string | null;
  dokter: { pegawaiId: string | null; nama: string } | null;
  petugas: string;
  createdAt: string;
}

export interface PemberianKontrasDTO {
  id: string;
  golongan: Golongan;
  zat: string;
  konsentrasi: string | null;
  dosisMl: number;
  rute: Rute;
  noBatch: string | null;
  diberikanAt: string;
  alasanZat: string | null;
  observasi: { hasil: "TidakAdaReaksi" | "AdaReaksi"; at: string; oleh: string } | null;
  petugas: string;
  createdAt: string;
  bisaHapus: boolean;
}

export interface VitalReaksi { td: string; nadi: number | null; napas: number | null; spo2: number | null }
export interface ReaksiKontrasDTO {
  id: string;
  pemberianId: string | null;
  /** Dicatat dari order ini. */
  orderIni: boolean;
  golongan: Golongan;
  zat: string | null;
  waktuRiwayat: string | null;
  mulaiAt: string | null;
  awitan: Awitan;
  gejala: string[];
  jenis: JenisReaksi;
  derajat: Derajat;
  bahayaKulit: boolean;
  penanganan: string[];
  vital: VitalReaksi | null;
  luaran: Luaran;
  triptase: boolean;
  rujukAlergi: boolean;
  catatan: string | null;
  petugas: string;
  createdAt: string;
  bisaHapus: boolean;
}

/** Alergi pasien di rekam medis (semua kunjungan) & pendaftaran; satu baris per alergen, terbaru menang. */
export interface AlergiPasienDTO {
  allergen: string;
  reaksi: string[];
  derajat: string | null;
  asal: string;
  tanggal: string;
  /** Menyebut media kontras tetapi belum dirinci di Riwayat reaksi. */
  kontras: { golongan: Golongan | null; zat: string | null } | null;
}

export interface KreatininDTO { nilai: number; satuan: string; at: string; tulisan: string | null }

export interface KontrasDTO {
  kunjunganId: string;
  skrining: SkriningKontrasDTO | null;
  pemberian: PemberianKontrasDTO[];
  reaksi: ReaksiKontrasDTO[];
  alergi: AlergiPasienDTO[];
  /** Kreatinin serum tervalidasi terbaru dari Lab EHIS. */
  kreatinin: KreatininDTO | null;
  kreatininTakTerbaca: string | null;
}
