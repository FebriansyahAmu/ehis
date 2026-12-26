import { api } from "@/lib/api/client";
import type { RiwayatObatPasienDTO } from "@/lib/schemas/resep/resep";

export async function getAlergiPasien(kunjunganId: string, signal?: AbortSignal): Promise<RiwayatObatPasienDTO> {
  const { data } = await api.get<RiwayatObatPasienDTO>(`/kunjungan/${encodeURIComponent(kunjunganId)}/alergi-pasien`, { signal });
  return data;
}
