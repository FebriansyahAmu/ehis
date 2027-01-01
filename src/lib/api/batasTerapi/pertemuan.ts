import { api } from "@/lib/api/client";
import type { HapusPertemuanInput, PertemuanDTO, PertemuanInput } from "@/lib/schemas/batasTerapi/pertemuan";

const jalur = (kunjunganId: string) => `/kunjungan/${encodeURIComponent(kunjunganId)}/pertemuan-keluarga`;

export async function listPertemuan(kunjunganId: string, signal?: AbortSignal): Promise<PertemuanDTO[]> {
  return (await api.get<PertemuanDTO[]>(jalur(kunjunganId), { signal })).data;
}

export async function catatPertemuan(kunjunganId: string, input: PertemuanInput, idempotencyKey: string): Promise<PertemuanDTO> {
  return (await api.post<PertemuanDTO>(jalur(kunjunganId), input, { idempotencyKey })).data;
}

export async function hapusPertemuan(kunjunganId: string, id: string, input: HapusPertemuanInput): Promise<void> {
  await api.del(`${jalur(kunjunganId)}/${encodeURIComponent(id)}`, { body: input });
}
