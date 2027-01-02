import { api } from "@/lib/api/client";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import type { PengesahanDTO, SahkanLembarInput } from "@/lib/schemas/intensif/pengesahan";

export type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";

const alamat = (kunjunganId: string): string => `/kunjungan/${encodeURIComponent(kunjunganId)}/lembar-pantau`;

export async function getLembarPantau(kunjunganId: string, tanggal: string | null, signal?: AbortSignal, latar = false): Promise<LembarPantauDTO> {
  const { data } = await api.get<LembarPantauDTO>(alamat(kunjunganId), {
    query: { tanggal: tanggal ?? undefined },
    signal,
    tanpaPulihSesi: latar,
  });
  return data;
}

export async function sahkanLembarPantau(kunjunganId: string, input: SahkanLembarInput, idempotencyKey: string): Promise<PengesahanDTO> {
  const { data } = await api.post<PengesahanDTO>(`${alamat(kunjunganId)}/pengesahan`, input, { idempotencyKey });
  return data;
}
