import { api } from "@/lib/api/client";
import type { AlergiPasienDTO } from "@/lib/schemas/resep/resep";

export async function getAlergiPasien(kunjunganId: string, signal?: AbortSignal): Promise<AlergiPasienDTO> {
  const { data } = await api.get<AlergiPasienDTO>(`/kunjungan/${encodeURIComponent(kunjunganId)}/alergi-pasien`, { signal });
  return data;
}
