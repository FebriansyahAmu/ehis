// Zod input + DTO — Implementasi Asuhan Keperawatan (sub-tab Implementasi di tab Keperawatan).
// Vocab dari aturan murni bersama (lib/keperawatan/implementasi/aturanImplementasi.ts); aturan
// lintas-isian (respon/alasan/pemberi instruksi wajib) ditegakkan Service lewat `validasiItem`.

import { z } from "zod";
import {
  ALASAN_TIDAK, BATAS, KATEGORI_TINDAKAN, SIFAT_TINDAKAN, STATUS_PELAKSANAAN,
  type AlasanTidak, type KategoriTindakan, type SifatTindakan, type StatusPelaksanaan,
} from "@/lib/keperawatan/implementasi/aturanImplementasi";
import type { Shift } from "@/lib/shift/jamShift";

export const KategoriEnum = z.enum(KATEGORI_TINDAKAN);
export const StatusEnum = z.enum(STATUS_PELAKSANAAN);
export const AlasanEnum = z.enum(ALASAN_TIDAK);
export const SifatEnum = z.enum(SIFAT_TINDAKAN);

export const ImplementasiItemInput = z.object({
  kategori: KategoriEnum,
  tindakan: z.string().trim().min(1, "Tindakan wajib").max(BATAS.tindakan),
  dariRencana: z.boolean().optional(),
  status: StatusEnum,
  respon: z.string().trim().max(BATAS.respon).optional(),
  alasan: AlasanEnum.optional(),
  alasanCatatan: z.string().trim().max(BATAS.alasanCatatan).optional(),
  sifat: SifatEnum.optional(),
  pemberiInstruksi: z.string().trim().max(BATAS.pemberiInstruksi).optional(),
  pemberiInstruksiId: z.string().uuid().optional(),
});
export type ImplementasiItemInput = z.infer<typeof ImplementasiItemInput>;

// POST /kunjungan/:id/implementasi-keperawatan — satu sesi (satu diagnosa, satu waktu).
export const CatatImplementasiInput = z.object({
  asuhanId: z.string().uuid(),
  waktu: z.string().optional(), // ISO / jam dinding RS; default sekarang
  items: z.array(ImplementasiItemInput).min(1, "Pilih minimal satu tindakan").max(BATAS.itemPerSesi),
});
export type CatatImplementasiInput = z.infer<typeof CatatImplementasiInput>;

export const HapusImplementasiInput = z.object({
  alasan: z.string().trim().min(BATAS.alasanHapusMin, "Alasan minimal 5 karakter").max(BATAS.alasanHapus),
});
export type HapusImplementasiInput = z.infer<typeof HapusImplementasiInput>;

export const IdParam = z.object({ id: z.string().uuid() });
export const ItemParam = z.object({ id: z.string().uuid(), itemId: z.string().uuid() });

export interface ImplementasiDTO {
  id: string;
  asuhanId: string;
  sesiId: string;
  /** Snapshot diagnosa induk saat dibaca (bisa sudah dihapus → tetap tampil di riwayat). */
  diagnosa: string;
  kodeSdki: string;
  kategori: KategoriTindakan;
  tindakan: string;
  dariRencana: boolean;
  status: StatusPelaksanaan;
  respon: string;
  alasan: AlasanTidak | null;
  alasanCatatan: string;
  sifat: SifatTindakan;
  pemberiInstruksi: string;
  waktu: string; // ISO
  shift: Shift;
  perawat: string;
  /** true bila penulisnya akun yang sedang login (boleh menghapus). */
  milikSaya: boolean;
}
