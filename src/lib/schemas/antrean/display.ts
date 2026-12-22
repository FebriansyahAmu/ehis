import { z } from "zod";
import { TahapPanggil } from "./nilai";

export const DisplayQuery = z.object({
  tahap: TahapPanggil.optional(),
  limit: z.coerce.number().int().min(1).max(30).default(12),
});
export type DisplayQuery = z.infer<typeof DisplayQuery>;

export interface PanggilanDTO {
  id: string;
  nomor: string;
  tahap: TahapPanggil;
  tujuan: string;
  panggilanKe: number;
  dipanggilAt: string;
}

export interface MenungguDTO {
  tahap: TahapPanggil;
  jumlah: number;
}

export interface DisplayDTO {
  waktu: string;
  panggilan: PanggilanDTO[];
  menunggu: MenungguDTO[];
}
