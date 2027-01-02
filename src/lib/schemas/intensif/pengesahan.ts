import { z } from "zod";
import type { KeadaanPengesahan } from "@/lib/intensif/pantau/pengesahan";

export const SahkanLembarInput = z.object({ tanggal: z.iso.date(), perubahanAt: z.iso.datetime() });
export type SahkanLembarInput = z.infer<typeof SahkanLembarInput>;

export interface PengesahanDTO {
  dokter: string;
  ruangan: string;
  pada: string;
}

export interface PengesahanLembarDTO {
  keadaan: KeadaanPengesahan;
  terakhir: PengesahanDTO | null;
  perubahanAt: string | null;
  boleh: boolean;
  belum: string[];
}
