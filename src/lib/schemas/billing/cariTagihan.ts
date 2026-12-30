import { z } from "zod";
import { KELAS_RAWAT } from "@/lib/ruangan/jenisRuangan";
import {
  MAKS_KATA, MIN_KATA, PENJAMIN_TAGIHAN, STATUS_TAGIHAN, UNIT_TAGIHAN,
} from "@/lib/billing/saringanTagihan";

const Tanggal = z.iso.date("Tanggal harus berformat YYYY-MM-DD");

const Saringan = z.object({
  q: z.string().trim().min(MIN_KATA).max(MAKS_KATA).optional(),
  kunjunganId: z.uuid().optional(),
  status: z.enum(STATUS_TAGIHAN).optional(),
  unit: z.enum(UNIT_TAGIHAN).optional(),
  penjamin: z.enum(PENJAMIN_TAGIHAN).optional(),
  kelas: z.enum(KELAS_RAWAT).optional(),
  dari: Tanggal.optional(),
  sampai: Tanggal.optional(),
});

const urutTanggal = ({ dari, sampai }: { dari?: string; sampai?: string }) => !dari || !sampai || dari <= sampai;
const TANGGAL_TERBALIK = { message: "Tanggal awal harus sebelum tanggal akhir", path: ["sampai"] };

export const CariTagihanQuery = Saringan.extend({
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25),
}).refine(urutTanggal, TANGGAL_TERBALIK);
export type CariTagihanQuery = z.infer<typeof CariTagihanQuery>;

export const RingkasanTagihanQuery = Saringan.extend({
  terbesar: z.coerce.number().int().min(0).max(20).default(0),
}).refine(urutTanggal, TANGGAL_TERBALIK);
export type RingkasanTagihanQuery = z.infer<typeof RingkasanTagihanQuery>;
