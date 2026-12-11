// Zod input + DTO — Pemeriksaan Penunjang (tab Pemeriksaan, sub Penunjang). Diagnostik bedside
// NON-Lab/Rad (hasil interpretatif). Daftar hidup per-item: create (tambah) · soft-delete (hapus);
// tanpa update (koreksi = hapus + baris baru). Input pakai OPTIONAL murni; normalisasi/default di Service.
// `isian` = form terstruktur per jenis — divalidasi Service terhadap katalog src/lib/pemeriksaan/penunjang.

import { z } from "zod";
import type { Isian, Kategori } from "@/lib/pemeriksaan/penunjang";

export const KATEGORI_PENUNJANG = ["normal", "borderline", "abnormal"] as const;

// ── Create (POST /kunjungan/:id/pemeriksaan-penunjang) ─────────────────────────
export const PemeriksaanPenunjangInput = z.object({
  jenis: z.string().trim().min(1, "Jenis wajib").max(100),
  keterangan: z.string().max(200).optional(),
  /** Narasi hasil. Boleh kosong bila `isian` terisi — Service menyusun dari katalog. */
  hasil: z.string().trim().max(4000).optional(),
  kesimpulan: z.string().max(500).optional(),
  kategori: z.enum(KATEGORI_PENUNJANG).optional(),
  /** Isian terstruktur { key: nilai } — bentuk & rentang dicek Service per jenis. */
  isian: z.record(z.string(), z.unknown()).optional(),
  waktu: z.string().optional(), // ISO; default now() di Service bila kosong
  pemeriksa: z.string().trim().optional(),  // default nama actor di Service
});
export type PemeriksaanPenunjangInput = z.infer<typeof PemeriksaanPenunjangInput>;

export const IdParam = z.object({ id: z.string().uuid() });
export const ItemParam = z.object({ id: z.string().uuid(), itemId: z.string().uuid() });
export type ItemParam = z.infer<typeof ItemParam>;

// ── DTO (response) ─────────────────────────────────────────────────────────────
export interface PemeriksaanPenunjangDTO {
  id: string;
  jenis: string;
  keterangan: string;
  hasil: string;
  kesimpulan: string;
  kategori: Kategori | null;
  /** Isian terstruktur (null = entri teks bebas lama / "Lainnya"). */
  isian: Isian | null;
  pemeriksa: string;
  waktu: string;   // ISO ("" bila null) — prefill DateTimePicker
  tanggal: string; // "DD Mon YYYY" (zona RS) — tampilan
  jam: string;     // "HH:mm" (zona RS) — tampilan
}
