import { api } from "@/lib/api/client";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";

export type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";

export async function getLembarPantau(kunjunganId: string, tanggal: string | null, signal?: AbortSignal, latar = false): Promise<LembarPantauDTO> {
  const { data } = await api.get<LembarPantauDTO>(`/kunjungan/${encodeURIComponent(kunjunganId)}/lembar-pantau`, {
    query: { tanggal: tanggal ?? undefined },
    signal,
    tanpaPulihSesi: latar,
  });
  return data;
}
