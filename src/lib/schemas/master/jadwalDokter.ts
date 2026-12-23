import { z } from "zod";
import { slotBentrok } from "@/lib/antrean/aturan/jadwal";

const JAM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam harus berformat HH:MM");
const KUOTA = z.number().int().min(0).max(500);

export const StatusJadwal = z.enum(["Aktif", "Cuti", "Nonaktif"]);
export type StatusJadwal = z.infer<typeof StatusJadwal>;

export const SlotInput = z
  .object({
    id: z.uuid().optional(),
    hari: z.number().int().min(1).max(7),
    jamMulai: JAM,
    jamSelesai: JAM,
    kuotaJkn: KUOTA,
    kuotaNonJkn: KUOTA,
    menitPerPasien: z.number().int().min(1).max(240).default(10),
  })
  .refine((s) => s.jamMulai < s.jamSelesai, { path: ["jamSelesai"], message: "Jam selesai harus sesudah jam mulai" });
export type SlotInput = z.infer<typeof SlotInput>;

const DaftarSlot = z
  .array(SlotInput)
  .max(50)
  .superRefine((slots, ctx) => {
    const bentrok = slotBentrok(slots);
    if (bentrok) {
      ctx.addIssue({
        code: "custom",
        message: `Jam ${bentrok[0].jamMulai}–${bentrok[0].jamSelesai} bentrok dengan ${bentrok[1].jamMulai}–${bentrok[1].jamSelesai}`,
      });
    }
  });

export const JadwalDokterQuery = z.object({
  locationId: z.uuid().optional(),
  dokterId: z.uuid().optional(),
});
export type JadwalDokterQuery = z.infer<typeof JadwalDokterQuery>;

export const BuatJadwalDokterInput = z.object({
  dokterId: z.uuid("Dokter tidak valid"),
  locationId: z.uuid("Poliklinik tidak valid"),
  status: StatusJadwal.default("Aktif"),
  slots: DaftarSlot.default([]),
});
export type BuatJadwalDokterInput = z.infer<typeof BuatJadwalDokterInput>;

export const UbahJadwalDokterInput = z.object({
  expectedVersion: z.number().int().min(0),
  status: StatusJadwal.optional(),
  slots: DaftarSlot.optional(),
});
export type UbahJadwalDokterInput = z.infer<typeof UbahJadwalDokterInput>;

export interface JadwalSlotDTO {
  id: string;
  hari: number;
  jamMulai: string;
  jamSelesai: string;
  kuotaJkn: number;
  kuotaNonJkn: number;
  menitPerPasien: number;
}

export interface JadwalDokterDTO {
  id: string;
  dokter: { id: string; nama: string; aktif: boolean };
  poli: { locationId: string; nama: string; kode: string | null; terimaAntrean: boolean };
  status: StatusJadwal;
  sumber: "Manual" | "HFIS";
  syncedAt: string | null;
  slots: JadwalSlotDTO[];
  version: number;
}

export interface PilihanJadwalDTO {
  dokter: { id: string; nama: string; spesialis: string }[];
  poli: { id: string; nama: string }[];
}
