import { z } from "zod";
import { SHIFT_MAR } from "@/lib/mar/jadwalMar";
import { SUMBER_OBAT } from "@/lib/mar/sumberObat";

export const MarShift = z.enum(SHIFT_MAR);
export type MarShift = z.infer<typeof MarShift>;

export const MarStatus = z.enum(["Diberikan", "Ditunda", "Ditolak", "TidakTersedia"]);
export type MarStatus = z.infer<typeof MarStatus>;

const Jam = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam harus HH:mm");

export const MarEntryInput = z.object({
  resepItemId: z.string().uuid("resepItemId harus UUID"),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD"),
  shift: MarShift,
  jadwal: Jam,
  status: MarStatus,
  waktuPemberian: Jam.optional(),
  sumberObat: z.enum(SUMBER_OBAT).optional(),
  menggantikan: z.string().uuid().optional(),
  verifikatorId: z.string().uuid("Verifikator kedua tidak valid").optional(),
  catatan: z.string().trim().max(1000).optional().transform((v) => v || undefined),
});
export type MarEntryInput = z.infer<typeof MarEntryInput>;

export const IdParam = z.object({ id: z.string().uuid() });

export interface AkhirObatDTO {
  pada: string;
  sebab: "Dihentikan" | "Dikembalikan" | "Dibatalkan";
  oleh?: string;
  alasan?: string;
}

export interface MarObatDTO {
  id: string;
  kodeObat: string;
  namaObat: string;
  dosis: string;
  rute: string;
  signa: string;
  isHAM: boolean;
  durasiHari: number;
  dipesan: string;
  statusResep: string;
  diserahkan?: string;
  akhir?: AkhirObatDTO;
}

export interface MarEntryDTO {
  id: string;
  resepItemId: string;
  tanggal: string;
  shift: MarShift;
  jadwal: string;
  status: MarStatus;
  waktuPemberian?: string;
  sumberObat?: string;
  perawat?: string;
  perawat2?: string;
  perawat2Id?: string;
  catatan?: string;
}

export interface MarDTO {
  kini: string;
  items: MarObatDTO[];
  entries: MarEntryDTO[];
}
