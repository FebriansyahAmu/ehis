// Skema Zod input BFF E-Klaim (/api/v1/eklaim/*) — validasi di boundary route (FLOWS §3). DTO keluaran
// ada di ./klaim.ts (tipe murni, dipakai juga klien browser).

import { z } from "zod";
import { STATUS_BPJS, type ModeKonektor } from "./klaim";

const Uuid = z.string().uuid("ID tidak valid");
const Versi = z.number().int().nonnegative();

export const KlaimIdParams = z.object({ id: Uuid });

/** C-A01 `GET /eklaim/kandidat`. */
export const KandidatQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  kesiapan: z.enum(["semua", "siap", "belum"]).optional(),
  jenisRawat: z.enum(["RI", "RJ", "semua"]).optional(),
  kunjunganId: Uuid.optional(),
});

/** C-A02 `GET /eklaim/klaim`. */
export const KlaimListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  kunjunganId: Uuid.optional(),
});

/** C-A03 `POST /eklaim/klaim` — episode ditentukan server dari kunjungan (utama atau pra-admisi). */
export const BuatKlaimInput = z.object({ kunjunganId: Uuid });
export type BuatKlaimInput = z.infer<typeof BuatKlaimInput>;

/** C-A05 / C-A13 / C-A15-segarkan — aksi tulis dengan penjaga versi. */
export const VersiInputSchema = z.object({ expectedVersion: Versi });

const WAJIB_KETERANGAN = new Set(["Pending", "TidakLayak", "Dispute"]);

/** C-A15 `POST /eklaim/klaim/:id/status` — input manual status verifikasi BPJS. */
export const CatatStatusBpjsInputSchema = z
  .object({
    status: z.enum(STATUS_BPJS),
    keterangan: z.string().trim().max(1000).nullable(),
    expectedVersion: Versi,
  })
  .superRefine((v, ctx) => {
    if (WAJIB_KETERANGAN.has(v.status) && !v.keterangan) {
      ctx.addIssue({ code: "custom", path: ["keterangan"], message: "Catatan verifikator wajib untuk status ini" });
    }
  });

/** C-A18 `DELETE /eklaim/klaim/:id` (body). */
export const HapusKlaimInputSchema = z.object({
  alasan: z.string().trim().min(5, "Alasan minimal 5 karakter").max(500),
  expectedVersion: Versi,
});

/** C-A22 `PATCH /eklaim/konfigurasi` — kunci tulis-saja (absen = tidak diubah). */
export const SimpanKonfigurasiInput = z.object({
  baseUrl: z.string().trim().url("URL tidak valid").max(300).nullable().optional(),
  kunci: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{64}$/, "Kunci enkripsi harus 64 karakter hex (dari menu Setup aplikasi E-Klaim)")
    .optional(),
  kodeTarif: z.string().trim().min(1).max(10).nullable().optional(),
  bulanWajibRme: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Format YYYY-MM")
    .optional(),
});
export type SimpanKonfigurasiInput = z.infer<typeof SimpanKonfigurasiInput>;

/** C-A22 `GET /eklaim/konfigurasi` — kunci TIDAK pernah dikembalikan (hanya keberadaan & sumbernya). */
export interface KonfigurasiEklaimDTO {
  mode: ModeKonektor;
  baseUrl: string | null;
  kunciTersimpan: boolean;
  kunciSumber: "konfigurasi" | "env" | "tiruan" | "kosong";
  kunciDiubahAt: string | null;
  kodeTarif: string | null;
  bulanWajibRme: string;
  timeoutMs: number;
  diubahOleh: string | null;
  updatedAt: string | null;
}
