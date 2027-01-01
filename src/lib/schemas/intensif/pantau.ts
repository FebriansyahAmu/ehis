import { z } from "zod";
import type { AcuanVital, ObservationDTO } from "@/lib/schemas/observation";
import type { VitalTerkini } from "@/lib/vital/terkini";

export const LembarPantauQuery = z.object({ tanggal: z.iso.date().optional() });
export type LembarPantauQuery = z.infer<typeof LembarPantauQuery>;

export interface LembarPantauDTO {
  tanggal: string;
  hariIni: string;
  tanggalAwal: string;
  mulaiAt: string;
  akhirAt: string;
  masukAt: string | null;
  jadwal: { jedaMenit: number; jatuhTempoAt: string } | null;
  acuan: AcuanVital;
  terkini: VitalTerkini | null;
  pantauTerakhir: ObservationDTO | null;
  baris: ObservationDTO[];
}
