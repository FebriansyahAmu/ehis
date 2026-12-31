// Zod input + DTO — tab Ventilator (log pemakaian ventilator per kunjungan, IGD/RI/ICU; EG-10).
// Daftar hidup per kunjungan: mulai (POST) · selesai (POST /:itemId/selesai, sekali) · koreksi
// (PATCH /:itemId, ber-versi, alasan wajib) · hapus lunak (DELETE /:itemId, alasan wajib).
// Jam dari form = jam dinding RS `YYYY-MM-DDTHH:mm` → server `parseClientDateTime`.

import { z } from "zod";

export const JENIS_VENTILASI = ["Invasif", "NonInvasif"] as const;
export const JALAN_NAPAS = ["ETT", "Trakeostomi", "Masker", "Nasal"] as const;
export const CARA_SELESAI = ["Weaning", "Ekstubasi_Tak_Terencana", "Meninggal", "Pindah_Rujuk", "Lainnya"] as const;

export type JenisVentilasi = (typeof JENIS_VENTILASI)[number];
export type JalanNapas = (typeof JALAN_NAPAS)[number];
export type CaraSelesai = (typeof CARA_SELESAI)[number];

/** Jalan napas yang sah per jenis: invasif lewat ETT/trakeostomi, non-invasif lewat masker/nasal. */
export const JALAN_NAPAS_PER_JENIS: Record<JenisVentilasi, readonly JalanNapas[]> = {
  Invasif: ["ETT", "Trakeostomi"],
  NonInvasif: ["Masker", "Nasal"],
};

const Waktu = z.string().trim().min(1, "Jam wajib diisi").max(40);
const Catatan = z.string().trim().max(1000);
const Alasan = z.string().trim().min(5, "Alasan minimal 5 karakter").max(500);

const jalanNapasCocok = (v: { jenis: JenisVentilasi; jalanNapas: JalanNapas }) => JALAN_NAPAS_PER_JENIS[v.jenis].includes(v.jalanNapas);
const PESAN_JALAN_NAPAS = { message: "Jalan napas tidak sesuai jenis ventilasi", path: ["jalanNapas"] };

// ── Mulai (POST /kunjungan/:id/ventilator) ──────────────────────────────────────
export const MulaiVentilasiInput = z
  .object({
    jenis: z.enum(JENIS_VENTILASI),
    jalanNapas: z.enum(JALAN_NAPAS),
    mulai: Waktu,
    catatan: Catatan.optional(),
  })
  .refine(jalanNapasCocok, PESAN_JALAN_NAPAS);
export type MulaiVentilasiInput = z.infer<typeof MulaiVentilasiInput>;

// ── Selesai (POST /kunjungan/:id/ventilator/:itemId/selesai) ────────────────────
export const SelesaiVentilasiInput = z.object({
  selesai: Waktu,
  caraSelesai: z.enum(CARA_SELESAI),
  catatan: Catatan.optional(),
});
export type SelesaiVentilasiInput = z.infer<typeof SelesaiVentilasiInput>;

// ── Koreksi (PATCH /kunjungan/:id/ventilator/:itemId) ───────────────────────────
export const KoreksiVentilasiInput = z
  .object({
    expectedVersion: z.number().int().min(0),
    jenis: z.enum(JENIS_VENTILASI),
    jalanNapas: z.enum(JALAN_NAPAS),
    mulai: Waktu,
    /** null = masih berjalan. */
    selesai: Waktu.nullable(),
    caraSelesai: z.enum(CARA_SELESAI).nullable(),
    catatan: Catatan.nullable(),
    alasan: Alasan,
  })
  .refine(jalanNapasCocok, PESAN_JALAN_NAPAS)
  .refine((v) => (v.selesai === null) === (v.caraSelesai === null), {
    message: "Cara selesai wajib diisi bersama jam selesai",
    path: ["caraSelesai"],
  });
export type KoreksiVentilasiInput = z.infer<typeof KoreksiVentilasiInput>;

// ── Hapus (DELETE /kunjungan/:id/ventilator/:itemId) ────────────────────────────
export const HapusVentilasiInput = z.object({ alasan: Alasan });
export type HapusVentilasiInput = z.infer<typeof HapusVentilasiInput>;

export const IdParam = z.object({ id: z.string().uuid() });
export const ItemParam = z.object({ id: z.string().uuid(), itemId: z.string().uuid() });

// ── DTO ─────────────────────────────────────────────────────────────────────────
export interface VentilasiDTO {
  id: string;
  dariIgd: boolean;
  jenis: JenisVentilasi;
  jalanNapas: JalanNapas;
  mulaiAt: string;
  selesaiAt: string | null;
  caraSelesai: CaraSelesai | null;
  catatan: string | null;
  mulaiOleh: string;
  selesaiOleh: string | null;
  koreksi: { oleh: string; alasan: string; at: string } | null;
  version: number;
}

export interface VentilasiStateDTO {
  items: VentilasiDTO[];
  kunjunganStatus: string;
  /** Awal kunjungan (batas bawah jam mulai − 24 jam). */
  kunjunganMulaiAt: string;
  /** Selesai kunjungan (null = masih dilayani). */
  kunjunganSelesaiAt: string | null;
}
