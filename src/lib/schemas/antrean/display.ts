import { z } from "zod";
import type { TahapPanggil } from "./nilai";

export const SuaraQuery = z.object({ panggilan: z.uuid("Panggilan tidak valid").optional() });
export type SuaraQuery = z.infer<typeof SuaraQuery>;

export interface PanggilanDTO {
  id: string;
  nomor: string;
  tahap: TahapPanggil;
  tujuan: string;
  poli: string | null;
  panggilanKe: number;
  masihDipanggil: boolean;
  dipanggilAt: string;
}

export interface IsiDisplay {
  panggilan: PanggilanDTO[];
  menunggu: Record<TahapPanggil, number>;
}

export interface DisplayDTO extends IsiDisplay {
  waktu: string;
}

export interface SlotDisplayDTO {
  id: string;
  hari: number;
  jamMulai: string;
  jamSelesai: string;
}

export interface JadwalDisplayDTO {
  dokter: string;
  poli: string;
  poliKode: string;
  slots: SlotDisplayDTO[];
}
