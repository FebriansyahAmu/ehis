import { api } from "@/lib/api/client";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";

export async function listJadwalAntrean(signal?: AbortSignal): Promise<JadwalDokterDTO[]> {
  return (await api.get<JadwalDokterDTO[]>("/antrean/jadwal", { signal })).data;
}
