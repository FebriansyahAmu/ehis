// Zod input + DTO — Pemeriksaan Fisik (tab Pemeriksaan Fisik IGD/RI/RJ, satu komponen shared).
// Append-only (read/create). Kolom JSONB `sistem` kini berbentuk Record<key,{status,teks,temuan}>
// (sistem tak diperiksa = tidak ada kunci); baris lama ber-string tetap terbaca lewat `bacaSistem`
// (lib/pemeriksaan/fisik). Aturan isian = `periksaIsian` (sama di UI & Service). Input pakai OPTIONAL
// murni (tanpa transform pengubah-tipe) → normalisasi/default di Service.

import { z } from "zod";
import { KESADARAN_OPSI, KU_OPSI, GIZI_OPSI, type HasilSistem } from "@/lib/pemeriksaan/fisik/katalogFisik";

export const KuEnum = z.enum(KU_OPSI);
export const KesadaranEnum = z.enum(KESADARAN_OPSI);
export const GiziEnum = z.enum(GIZI_OPSI);

const optStr = z.string().trim().max(4000).optional();

export const OrientasiSchema = z.object({
  waktu: z.boolean(),
  tempat: z.boolean(),
  orang: z.boolean(),
});

export const HasilSistemSchema = z.object({
  status: z.enum(["normal", "abnormal"]),
  teks: z.string().trim().max(2000),
  temuan: z.array(z.string().trim().min(1).max(60)).max(20),
});

// ── Create (POST /kunjungan/:id/pemeriksaan-fisik) ─────────────────────────────
export const PemeriksaanFisikInput = z.object({
  waktuPemeriksaan: z.string().optional(), // ISO; default now() di Service
  dokterPemeriksa: optStr,                   // dari roster ruangan
  ku: KuEnum,
  kesadaran: KesadaranEnum,
  gizi: GiziEnum,
  orientasi: OrientasiSchema.optional(),
  catatanGeneralis: optStr,
  sistem: z.record(z.string(), HasilSistemSchema),
  catatanUmum: optStr,                       // kesimpulan pemeriksaan
});
export type PemeriksaanFisikInput = z.infer<typeof PemeriksaanFisikInput>;

export const IdParam = z.object({ id: z.string().uuid() });

/** ?lingkup=pasien → semua pemeriksaan pasien lintas kunjungan (riwayat perjalanan). */
export const PemeriksaanFisikQuery = z.object({
  lingkup: z.enum(["kunjungan", "pasien"]).optional(),
});

// ── DTO (response) ─────────────────────────────────────────────────────────────
export interface PemeriksaanFisikDTO {
  id: string;
  kunjunganId: string;
  unit: "IGD" | "RawatJalan" | "RawatInap";
  noKunjungan: string;
  waktuPemeriksaan: string; // ISO
  dokter: string;
  perawat: string;          // pencatat (akun login)
  ku: string;
  kesadaran: string;
  gizi: string;
  mobilitas?: string;       // data lama (form tak lagi menanyakan)
  orientasi: { waktu: boolean; tempat: boolean; orang: boolean };
  catatanGeneralis: string;
  sistem: Record<string, HasilSistem>;
  temuanAbnormal: string[]; // "sistem.temuan" (baru) atau id checklist lama
  temuanLain: string[];     // data lama
  catatanUmum: string;
  createdAt: string;
}
