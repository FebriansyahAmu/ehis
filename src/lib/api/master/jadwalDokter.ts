import type { z } from "zod";
import { api } from "@/lib/api/client";
import type {
  BuatJadwalDokterInput,
  JadwalDokterDTO,
  JadwalDokterQuery,
  PilihanJadwalDTO,
  UbahJadwalDokterInput,
} from "@/lib/schemas/master/jadwalDokter";

const DASAR = "/master/jadwal-dokter";
const jalur = (id: string) => `${DASAR}/${encodeURIComponent(id)}`;

export async function listJadwalDokter(query: JadwalDokterQuery = {}, signal?: AbortSignal): Promise<JadwalDokterDTO[]> {
  return (await api.get<JadwalDokterDTO[]>(DASAR, { query, signal })).data;
}

export async function getPilihanJadwal(signal?: AbortSignal): Promise<PilihanJadwalDTO> {
  return (await api.get<PilihanJadwalDTO>(`${DASAR}/pilihan`, { signal })).data;
}

export async function buatJadwalDokter(input: z.input<typeof BuatJadwalDokterInput>): Promise<JadwalDokterDTO> {
  return (await api.post<JadwalDokterDTO>(DASAR, input)).data;
}

export async function ubahJadwalDokter(
  id: string,
  input: z.input<typeof UbahJadwalDokterInput>,
): Promise<JadwalDokterDTO> {
  return (await api.patch<JadwalDokterDTO>(jalur(id), input)).data;
}

export async function hapusJadwalDokter(id: string, expectedVersion: number): Promise<void> {
  await api.del(jalur(id), { query: { expectedVersion } });
}
