// Zod input + DTO — rekam medis Informed Consent (tab IC, per-kunjungan, shared IGD/RI/RJ).
// Format 2 (2026-12-12): butir pemberian informasi terstruktur sesuai UU 17/2023 Ps. 293–294 +
// PMK 290/2008 (lihat lib/informed-consent/aturanIc.ts). Daftar hidup per-item, immutable
// (add/delete only). TTD = PNG data URL base64. Baris lama (informasi NULL) tetap terbaca.
// No. formulir diterbitkan SERVER (IC-<YYMM>-<NNNN>). Identitas penanda "Pasien Sendiri" diambil
// server dari data pasien (bukan dari klien).

import { z } from "zod";
import { ISI_MAKS, KODE_BUTIR, type KodeButir } from "@/lib/informed-consent/aturanIc";

const optStr = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));

const Ttd = z.object({
  metode: z.enum(["draw", "webcam"]),
  data: z.string().startsWith("data:image/").max(1_500_000),
});

// ── Create (POST /kunjungan/:id/consent) ───────────────────────────────────────
export const InformedConsentInput = z.object({
  tindakan: z.object({
    id: z.string().uuid().optional(),                          // ref master.Tindakan (absen = manual)
    nama: z.string().trim().min(3, "Tindakan wajib diisi").max(500),
    kategori: z.string().trim().max(120).optional(),
  }),
  dokterPelaksana: z.string().trim().min(1, "Dokter pelaksana wajib").max(200),
  pemberiInformasi: optStr(200),                                // absen = dokter pelaksana

  informasi: z.array(z.object({
    kode: z.enum(KODE_BUTIR),
    isi: z.string().trim().max(ISI_MAKS),
    dipahami: z.boolean(),
  })).max(KODE_BUTIR.length)
    .refine((a) => new Set(a.map((b) => b.kode)).size === a.length, "Butir informasi ganda"),
  pertanyaanPasien: optStr(2000),

  penanda: z.object({
    hubungan: z.string().trim().min(1).max(80),
    nama: z.string().trim().max(200).default(""),
    jenisKelamin: z.enum(["L", "P"]).optional(),
    tglLahir: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    alamat: optStr(300),
    telepon: optStr(30),
  }),
  penerjemah: z.object({
    nama: z.string().trim().max(200),
    bahasa: z.string().trim().max(80),
  }).nullable().optional(),

  keputusan: z.enum(["setuju", "menolak"]),
  alasanTolak: optStr(2000),

  saksiPetugas: z.string().trim().max(200),
  saksiPasien: optStr(200),

  ttd: z.object({
    penanda: Ttd.optional(),
    dokter: Ttd.optional(),
    saksi: Ttd.optional(),
  }).default({}),

  /** Jam dinding RS "YYYY-MM-DDTHH:mm" (server konversi via parseClientDateTime). */
  waktuPersetujuan: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Format waktu tidak valid"),
});
export type InformedConsentInput = z.input<typeof InformedConsentInput>;
export type InformedConsentParsed = z.output<typeof InformedConsentInput>;

export const ConsentItemParam = z.object({
  id: z.string().uuid(),
  itemId: z.string().uuid(),
});
export type ConsentItemParam = z.infer<typeof ConsentItemParam>;

// ── DTO ────────────────────────────────────────────────────────────────────────
export interface ButirInformasiDTO { kode: KodeButir; isi: string; dipahami: boolean }
export interface PenandaDetailDTO { jenisKelamin?: "L" | "P"; tglLahir?: string; alamat?: string; telepon?: string }

/** Daftar — TANPA data TTD (hasSignature = derived). */
export interface InformedConsentDTO {
  id: string;
  noFormulir: string;
  /** 2 = format terstruktur (informasi terisi) · 1 = baris lama. */
  format: 1 | 2;
  tindakanId: string | null;
  tindakanNama: string;
  tindakanKategori: string | null;
  informasi: ButirInformasiDTO[];
  pertanyaanPasien: string | null;
  // kolom format lama (dibaca template untuk baris lama)
  tujuan: string | null;
  manfaat: string | null;
  risiko: string[];
  risikoLain: string | null;
  alternatif: string | null;
  konsekuensiTolak: string | null;
  keputusan: "setuju" | "menolak";
  alasanTolak: string | null;
  penandaHubungan: string;
  penandaNama: string;
  penandaDetail: PenandaDetailDTO | null;
  penerjemah: { nama: string; bahasa: string } | null;
  /** Format 2: saksi1 = saksi tenaga medis/kesehatan · saksi2 = saksi pihak pasien. */
  saksi1: string | null;
  saksi2: string | null;
  namaDokter: string;
  pemberiInformasi: string | null;
  signatureMethod: string | null;
  hasSignature: boolean;
  signedAt: string | null;       // ISO
  waktuPersetujuan: string;      // ISO
  petugas: string;
  createdAt: string;             // ISO
}

/** Detail (GET /:itemId) — + TTD + identitas pasien (untuk cetak). */
export interface InformedConsentDetailDTO extends InformedConsentDTO {
  signatureData: string | null;
  ttdDokter: string | null;
  ttdSaksi: string | null;
  pasien: { nama: string; noRm: string; tanggalLahir: string | null; jenisKelamin: "L" | "P" | null } | null;
}
