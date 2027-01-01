import { z } from "zod";
import type { EpisodeVentilator, SetelanAlat } from "@/lib/intensif/pantau/ventilator";
import type { AsalJeda } from "@/lib/intensif/rencana/jeda";
import type { PenilaianHarian } from "@/lib/intensif/rencana/penilaianHarian";
import type { Sasaran } from "@/lib/intensif/rencana/sasaran";
import type { AcuanVital, ObservationDTO } from "@/lib/schemas/observation";
import type { VitalTerkini } from "@/lib/vital/terkini";
import type { CairanLembarDTO } from "./cairan";
import type { KeadaanRencanaDTO } from "./rencanaPantau";

export const LembarPantauQuery = z.object({ tanggal: z.iso.date().optional() });
export type LembarPantauQuery = z.infer<typeof LembarPantauQuery>;

export type BarisPantauDTO = ObservationDTO & { sasaran: Sasaran };

export interface VentilatorLembarDTO {
  episode: EpisodeVentilator[];
  setelanTerakhir: { waktu: string; setelan: SetelanAlat } | null;
}

export interface LembarPantauDTO {
  tanggal: string;
  hariIni: string;
  tanggalAwal: string;
  mulaiAt: string;
  akhirAt: string;
  masukAt: string | null;
  jadwal: { jedaMenit: number; asal: AsalJeda; jatuhTempoAt: string } | null;
  rencana: KeadaanRencanaDTO | null;
  penilaian: PenilaianHarian[];
  acuan: AcuanVital & { beratPrediksi: number | null };
  terkini: VitalTerkini | null;
  pantauTerakhir: ObservationDTO | null;
  baris: BarisPantauDTO[];
  cairan: CairanLembarDTO;
  ventilator: VentilatorLembarDTO;
}
