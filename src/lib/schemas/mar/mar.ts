import { z } from "zod";
import { SHIFT_MAR } from "@/lib/mar/jadwalMar";

export const MarShift = z.enum(SHIFT_MAR);
export type MarShift = z.infer<typeof MarShift>;

export const MarStatus = z.enum(["Diberikan", "Ditunda", "Ditolak", "TidakTersedia"]);
export type MarStatus = z.infer<typeof MarStatus>;

const Jam = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam harus HH:mm");

const optStr = z.string().trim().optional().transform((v) => (v ? v : undefined));

// ── Entri (POST /kunjungan/:id/mar) ───────────────────────────────────────────
export const MarEntryInput = z.object({
  resepItemId: z.string().uuid("resepItemId harus UUID"),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD"),
  shift: MarShift,
  jadwal: Jam,
  status: MarStatus,
  waktuPemberian: Jam.optional(),
  menggantikan: z.string().uuid().optional(),
  perawat2: optStr, // verifikator ke-2 — wajib saat item HAM + status Diberikan
  catatan: optStr,
});
export type MarEntryInput = z.infer<typeof MarEntryInput>;

export const IdParam = z.object({ id: z.string().uuid() });

// ── DTO ───────────────────────────────────────────────────────────────────────

/** Baris obat MAR — diturunkan dari ResepItem order non-batal kunjungan (bukan tabel sendiri). */
export interface MarObatDTO {
  id: string;       // ResepItem.id (key entri)
  namaObat: string;
  dosis: string;
  rute: string;
  signa: string;
  kategori: string; // Reguler/Narkotika/Psikotropika (snapshot resep)
  isHAM: boolean;
  dipesan: string;
  aktif: boolean;   // order non-batal
}

export interface MarEntryDTO {
  id: string;
  resepItemId: string;
  tanggal: string;
  shift: MarShift;
  jadwal: string;
  status: MarStatus;
  waktuPemberian?: string; // "HH:mm"
  perawat?: string;
  perawat2?: string;
  catatan?: string;
}

export interface MarDTO {
  kini: string;
  items: MarObatDTO[];
  entries: MarEntryDTO[];
}
