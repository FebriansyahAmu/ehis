import { api } from "@/lib/api/client";
import { emitRecordChange } from "@/lib/realtime/recordBus";
import type { KeluarIntensifDTO, PindahanDTO, PutuskanKeluarInput } from "@/lib/schemas/intensif/keluar";

const jalur = (kunjunganId: string) => `/kunjungan/${encodeURIComponent(kunjunganId)}/keluar-intensif`;

export async function getKeluarIntensif(kunjunganId: string, signal?: AbortSignal, latar = false): Promise<KeluarIntensifDTO> {
  return (await api.get<KeluarIntensifDTO>(jalur(kunjunganId), { signal, tanpaPulihSesi: latar })).data;
}

export async function putuskanKeluarIntensif(kunjunganId: string, input: PutuskanKeluarInput, idempotencyKey: string): Promise<KeluarIntensifDTO> {
  const { data } = await api.post<KeluarIntensifDTO>(jalur(kunjunganId), input, { idempotencyKey });
  emitRecordChange(kunjunganId, "order");
  return data;
}

export async function getPindahanIntensif(signal?: AbortSignal, latar = false): Promise<PindahanDTO[]> {
  return (await api.get<PindahanDTO[]>("/intensif/pindahan", { signal, tanpaPulihSesi: latar })).data;
}
