import { z } from "zod";
import { TahapPanggil } from "./nilai";

const MAKS_TEMPAT = 60;

const daftarId = (pesan: string) =>
  z
    .string()
    .default("")
    .transform((s) => s.split(",").filter(Boolean))
    .pipe(z.array(z.uuid(pesan)).max(MAKS_TEMPAT));

export const SuaraQuery = z.object({
  panggilan: z.uuid("Panggilan tidak valid").optional(),
  contoh: TahapPanggil.default("Admisi"),
});
export type SuaraQuery = z.infer<typeof SuaraQuery>;

export const DisplayPoliQuery = z.object({ poli: daftarId("Poliklinik tidak valid") });
export type DisplayPoliQuery = z.infer<typeof DisplayPoliQuery>;

export const DisplayFarmasiQuery = z.object({ pos: daftarId("Pos farmasi tidak valid") });
export type DisplayFarmasiQuery = z.infer<typeof DisplayFarmasiQuery>;

export interface PanggilanDTO {
  id: string;
  nomor: string;
  tahap: TahapPanggil;
  tujuan: string;
  poli: string | null;
  panggilanKe: number;
  masihDipanggil: boolean;
  dipanggilAt: string;
  pasien?: string;
  dokter?: string;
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
  poliId: string | null;
  poli: string;
  poliKode: string;
  slots: SlotDisplayDTO[];
}

export interface TempatDisplayDTO {
  id: string;
  nama: string;
  ket: string;
}
