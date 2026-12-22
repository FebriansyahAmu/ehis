import type { z } from "zod";
import { api } from "@/lib/api/client";
import type {
  BuatJadwalDokterInput,
  JadwalDokterDTO,
  JadwalDokterQuery,
  UbahJadwalDokterInput,
} from "@/lib/schemas/master/jadwalDokter";

const DASAR = "/master/jadwal-dokter";

export async function listJadwalDokter(query: JadwalDokterQuery = {}, signal?: AbortSignal): Promise<JadwalDokterDTO[]> {
  return (await api.get<JadwalDokterDTO[]>(DASAR, { query, signal })).data;
}

export async function buatJadwalDokter(input: z.input<typeof BuatJadwalDokterInput>): Promise<JadwalDokterDTO> {
  return (await api.post<JadwalDokterDTO>(DASAR, input)).data;
}

export async function ubahJadwalDokter(
  id: string,
  input: z.input<typeof UbahJadwalDokterInput>,
): Promise<JadwalDokterDTO> {
  return (await api.patch<JadwalDokterDTO>(`${DASAR}/${encodeURIComponent(id)}`, input)).data;
}
