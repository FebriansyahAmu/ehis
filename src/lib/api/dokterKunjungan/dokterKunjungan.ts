import { api } from "@/lib/api/client";
import type { DokterKunjunganDTO } from "@/lib/schemas/dokterKunjungan/dokterKunjungan";

export type { DokterKunjunganDTO };

export async function listDokterKunjungan(kunjunganId: string, signal?: AbortSignal): Promise<DokterKunjunganDTO[]> {
  const { data } = await api.get<DokterKunjunganDTO[]>(`/kunjungan/${encodeURIComponent(kunjunganId)}/dokter`, { signal });
  return data;
}
