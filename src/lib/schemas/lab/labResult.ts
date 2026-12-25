// Zod input + DTO — Entry Hasil Lab (nilai pemeriksaan per parameter utk 1 LabOrder).
// 1 hasil = header (analis + catatan + criticalNotifs) + values[] (baris per parameter).
// Mirror FE HasilItem/CriticalNotif (labShared). Lihat medicalrecord.LabResult / LabResultValue.
// Selaras schemas/lab/labOrder.ts.

import { z } from "zod";
import type { FlagHasil } from "@/lib/lab/aturanHasil";

const optStr = z.string().trim().optional().transform((v) => (v ? v : undefined));

export const LaporanKritisInput = z.object({
  rowKey: z.string().trim().min(1).max(120),
  metode: z.enum(["Telepon", "SMS", "WhatsApp", "Langsung"]),
  konfirmasiOleh: z.string().trim().min(1, "Isi nama penerima laporan").max(200),
});
export type LaporanKritisInput = z.infer<typeof LaporanKritisInput>;

export const SaveLabResultInput = z.object({
  catatan: z.string().trim().max(1000).optional().transform((v) => v || undefined),
  laporanKritis: z.array(LaporanKritisInput).max(500).default([]),
  values: z.array(z.object({
    rowKey: z.string().trim().min(1).max(120),
    nilai: z.string().trim().max(500).optional().transform((v) => v || undefined),
  })).min(1, "Minimal 1 parameter hasil").max(500),
});
export type SaveLabResultInput = z.infer<typeof SaveLabResultInput>;
export type SaveLabResultBody = z.input<typeof SaveLabResultInput>;

// ── Validasi hasil (POST /lab/orders/:id/validasi) — SpPK stamp + Divalidasi → Selesai ──
// validatorPegawaiId = dokter terpilih (HARUS ter-assign Lab — diverifikasi server; nama diturunkan
// dari roster, anti-spoof). `validator` (nama) hanya fallback utk actor bypass (superuser/global).
export const ValidateLabResultInput = z.object({
  validatorPegawaiId: z.string().uuid().optional(),
  validator: optStr,        // fallback nama (actor bypass) — non-bypass: diturunkan dari roster
  catatanValidator: optStr,
});
export type ValidateLabResultInput = z.infer<typeof ValidateLabResultInput>;
export type ValidateLabResultBody = z.input<typeof ValidateLabResultInput>;

export interface CriticalNotifDTO {
  testNama: string;
  nilai: string;
  threshold: string;
  konfirmasiOleh?: string;
  metode?: LaporanKritisInput["metode"];
  waktu?: string;
  confirmed: boolean;
}

export interface LabValueDTO {
  id: string;
  rowKey: string;
  labTestId: string | null;
  labParameterId: string | null;
  kodeTes: string;
  nama: string;
  kategori: string;
  nilai: string | null;
  satuan: string;
  rujukanStr: string;
  nilaiMin: number | null;
  nilaiMax: number | null;
  criticalLow: number | null;
  criticalHigh: number | null;
  flag: FlagHasil | null;
  urutan: number;
}

export interface LabResultDTO {
  id: string;
  labOrderId: string;
  kunjunganId: string;
  analis: string;
  catatan: string | null;
  criticalNotifs: CriticalNotifDTO[];
  values: LabValueDTO[];
  /** Validasi (SpPK) — null bila belum divalidasi. */
  validator: string | null;
  catatanValidator: string | null;
  validatedAt: string | null; // ISO
  createdAt: string; // ISO
}
