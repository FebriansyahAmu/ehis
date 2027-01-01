import { api } from "@/lib/api/client";
import type { RencanaPantauDTO, SimpanRencanaInput } from "@/lib/schemas/intensif/rencanaPantau";

export async function simpanRencanaPantau(kunjunganId: string, input: SimpanRencanaInput, idempotencyKey: string): Promise<RencanaPantauDTO> {
  const { data } = await api.post<RencanaPantauDTO>(`/kunjungan/${encodeURIComponent(kunjunganId)}/rencana-pantau`, input, { idempotencyKey });
  return data;
}
