import { z } from "zod";
import type { AksiRencana } from "@/lib/intensif/rencana/berlaku";
import { JEDA_RENCANA } from "@/lib/intensif/rencana/jeda";
import type { RentangSasaran, Sasaran } from "@/lib/intensif/rencana/sasaran";
import type { DokterTercatat } from "@/lib/schemas/batasTerapi/batasTerapi";

export const MAKS_CATATAN_RENCANA = 500;

const teks = z.string().trim().max(MAKS_CATATAN_RENCANA, `Paling banyak ${MAKS_CATATAN_RENCANA} huruf`);
const alasan = teks.min(1, "Tulis alasannya");
const Jeda = z.literal(JEDA_RENCANA, { error: "Pilih jedanya" });
const Rentang = z.strictObject({ min: z.int().nullable(), maks: z.int().nullable() }).nullable();

const Tetapkan = z.strictObject({
  aksi: z.literal("Tetapkan"),
  menggantikan: z.uuid().nullable(),
  jedaMenit: Jeda.nullable(),
  sasaran: z.strictObject({ map: Rentang, spo2: Rentang, rass: Rentang, tidal: Rentang.default(null), dorong: Rentang.default(null) }),
  catatan: teks,
});
export type TetapkanRencanaInput = z.infer<typeof Tetapkan>;

const Percepat = z.strictObject({ aksi: z.literal("Percepat"), menggantikan: z.uuid().nullable(), jedaMenit: Jeda, alasan });
export type PercepatRencanaInput = z.infer<typeof Percepat>;

const Kembalikan = z.strictObject({ aksi: z.literal("Kembalikan"), menggantikan: z.uuid(), alasan });
export type KembalikanRencanaInput = z.infer<typeof Kembalikan>;

export const SimpanRencanaInput = z.discriminatedUnion("aksi", [Tetapkan, Percepat, Kembalikan]);
export type SimpanRencanaInput = z.infer<typeof SimpanRencanaInput>;

export interface RencanaPantauDTO {
  id: string;
  aksi: AksiRencana;
  jedaMenit: number | null;
  jedaPerawatMenit: number | null;
  sasaran: Sasaran;
  catatan: string | null;
  alasan: string | null;
  dokter: string | null;
  petugas: string;
  ruanganNama: string;
  pada: string;
}

export interface KeadaanRencanaDTO {
  berlaku: RencanaPantauDTO | null;
  riwayat: RencanaPantauDTO[];
  jedaRuanganMenit: number;
  sasaran: Sasaran;
  oksigen: RentangSasaran | null;
  dokterSendiri: DokterTercatat | null;
  bisaMempercepat: boolean;
}
