import { api } from "@/lib/api/client";
import type { FungsiGinjalPasienDTO } from "@/lib/schemas/ginjal/fungsiGinjal";

export async function getFungsiGinjal(kunjunganId: string, signal?: AbortSignal): Promise<FungsiGinjalPasienDTO> {
  const { data } = await api.get<FungsiGinjalPasienDTO>(`/kunjungan/${encodeURIComponent(kunjunganId)}/fungsi-ginjal`, { signal });
  return data;
}
