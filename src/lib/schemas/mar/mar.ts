import { z } from "zod";
import { galatVolume } from "@/lib/cairan/volume";
import { CARA_BUANG } from "@/lib/mar/sisaObat";
import { SUMBER_OBAT, type SumberObat } from "@/lib/mar/sumberObat";
import { BuktiPetugas, KonfirmasiPetugasInput } from "@/lib/schemas/petugas/petugasPilihan";
import type { BatasObatDTO, InstruksiObatDTO } from "@/lib/schemas/resep/resep";
import { SHIFT, type AturanShift } from "@/lib/shift/jamShift";

export const MarShift = z.enum(SHIFT);
export type MarShift = z.infer<typeof MarShift>;

export const MarStatus = z.enum(["Diberikan", "Ditunda", "Ditolak", "TidakTersedia"]);
export type MarStatus = z.infer<typeof MarStatus>;

const Jam = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam harus HH:mm");

const Dosis = {
  resepItemId: z.string().uuid("resepItemId harus UUID"),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD"),
  shift: MarShift,
  jadwal: Jam,
};

export const SisaObatInput = z.discriminatedUnion("jenis", [
  z.object({ jenis: z.literal("Habis") }),
  z.object({
    jenis: z.literal("Dibuang"),
    jumlah: z.number({ message: "Isi jumlah yang dibuang" }).positive("Isi jumlah yang dibuang").max(9999),
    satuan: z.string().trim().min(1, "Isi satuannya").max(20),
    cara: z.enum(CARA_BUANG, { message: "Pilih cara membuangnya" }),
  }),
]);
export type SisaObatInput = z.infer<typeof SisaObatInput>;

export const KonfirmasiDosisInput = KonfirmasiPetugasInput.extend(Dosis);
export type KonfirmasiDosisInput = z.infer<typeof KonfirmasiDosisInput>;

const TanggalSaja = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD");

export const BatchDipakai = z.object({
  batchNo: z.string().trim().min(1, "Isi nomor batch").max(60),
  kedaluwarsa: TanggalSaja.nullable().default(null),
});

export const MarEntryInput = z.object({
  ...Dosis,
  status: MarStatus,
  waktuPemberian: Jam.optional(),
  sumberObat: z.enum(SUMBER_OBAT).optional(),
  jumlah: z.number({ message: "Isi jumlah yang diambil" }).int("Isi jumlah dalam angka bulat").min(1, "Isi jumlah yang diambil").max(999).optional(),
  tempatId: z.string().uuid().optional(),
  batch: BatchDipakai.optional(),
  sisa: SisaObatInput.optional(),
  volume: z.number().refine((volume) => galatVolume("IV", volume) === null, { error: ({ input }) => galatVolume("IV", Number(input)) ?? undefined }).optional(),
  volumeTerbaca: z.number().int().nonnegative().optional(),
  menggantikan: z.string().uuid().optional(),
  buktiPetugas: BuktiPetugas.optional(),
  catatan: z.string().trim().max(1000).optional().transform((v) => v || undefined),
});
export type MarEntryInput = z.infer<typeof MarEntryInput>;

export const IdParam = z.object({ id: z.string().uuid() });

export const TempatObatQuery = z.object({ resepItemId: z.string().uuid("resepItemId harus UUID") });
export type TempatObatQuery = z.infer<typeof TempatObatQuery>;

export interface TempatObatDTO {
  id: string;
  nama: string;
  sumber: SumberObat;
  jumlah: number;
  batch: { batchNo: string; kedaluwarsa: string | null; jumlah: number }[];
}

export interface AkhirObatDTO {
  pada: string;
  sebab: "Dihentikan" | "Dikembalikan" | "Dibatalkan" | "LewatDurasi";
  oleh?: string;
  alasan?: string;
}

export interface MarObatDTO {
  id: string;
  resepId: string;
  kodeObat: string;
  namaObat: string;
  dosis: string;
  rute: string;
  signa: string;
  satuan: string;
  isHAM: boolean;
  narkotika: boolean;
  durasiHari: number;
  dipesan: string;
  statusResep: string;
  diserahkan?: string;
  batas?: BatasObatDTO;
  akhir?: AkhirObatDTO;
  instruksi: InstruksiObatDTO[];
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
  jumlah?: number;
  tempat?: { id: string; nama: string };
  batch?: { batchNo: string; kedaluwarsa: string | null };
  sisa?: SisaObatInput;
  volume?: number;
  catatan?: string;
}

export interface MarDTO {
  kini: string;
  aturanShift: AturanShift;
  items: MarObatDTO[];
  entries: MarEntryDTO[];
}
