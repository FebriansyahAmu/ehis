import { z } from "zod";
import type { JenisRiwayat } from "@/lib/pengguna/riwayat";

export const ListRiwayatAkunQuery = z.object({
  cursor: z.uuid("Halaman tidak dikenal").optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListRiwayatAkunQuery = z.infer<typeof ListRiwayatAkunQuery>;

export interface RiwayatAkunDTO {
  id: string;
  jenis: JenisRiwayat;
  sebelum: string[];
  sesudah: string[];
  alasan: string | null;
  olehNama: string;
  waktu: string;
}
