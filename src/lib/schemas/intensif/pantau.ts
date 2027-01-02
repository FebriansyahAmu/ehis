import { z } from "zod";
import type { EpisodeVentilator, SetelanAlat } from "@/lib/intensif/pantau/ventilator";
import type { AsalJeda } from "@/lib/intensif/rencana/jeda";
import type { PenilaianHarian } from "@/lib/intensif/rencana/penilaianHarian";
import type { Sasaran } from "@/lib/intensif/rencana/sasaran";
import type { CpptEntryDTO } from "@/lib/schemas/cppt/cppt";
import type { DokterTercatat } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { AcuanVital, ObservationDTO } from "@/lib/schemas/observation";
import type { VitalTerkini } from "@/lib/vital/terkini";
import type { CairanLembarDTO } from "./cairan";
import type { PengesahanLembarDTO } from "./pengesahan";
import type { KeadaanRencanaDTO } from "./rencanaPantau";

export const LembarPantauQuery = z.object({ tanggal: z.iso.date().optional() });
export type LembarPantauQuery = z.infer<typeof LembarPantauQuery>;

export type BarisPantauDTO = ObservationDTO & { sasaran: Sasaran };

export interface VentilatorLembarDTO {
  episode: EpisodeVentilator[];
  setelanTerakhir: { waktu: string; setelan: SetelanAlat } | null;
}

export interface PerkembanganDTO {
  penulis: DokterTercatat | null;
  catatan: CpptEntryDTO[];
}

export interface LembarPantauDTO {
  tanggal: string;
  hariIni: string;
  tanggalAwal: string;
  tanggalAkhir: string;
  mulaiAt: string;
  akhirAt: string;
  ruangan: string | null;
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
  perkembangan: PerkembanganDTO | null;
  pengesahan: PengesahanLembarDTO;
}
