import { api } from "@/lib/api/client";
import { emitRecordChange } from "@/lib/realtime/recordBus";
import type { PoctBody, PoctDTO, PoctKunjunganDTO, PoctOrderDTO } from "@/lib/schemas/lab/poct";

const alamat = (kunjunganId: string) => `/kunjungan/${encodeURIComponent(kunjunganId)}/poct`;

export async function getPoct(kunjunganId: string, signal?: AbortSignal): Promise<PoctKunjunganDTO> {
  const { data } = await api.get<PoctKunjunganDTO>(alamat(kunjunganId), { signal });
  return data;
}

export async function catatPoct(kunjunganId: string, isi: PoctBody, idempotencyKey: string): Promise<PoctDTO> {
  const { data } = await api.post<PoctDTO>(alamat(kunjunganId), isi, { idempotencyKey });
  emitRecordChange(kunjunganId, "order");
  return data;
}

export async function batalkanPoct(kunjunganId: string, poctId: string, alasan: string): Promise<PoctDTO> {
  const { data } = await api.post<PoctDTO>(`${alamat(kunjunganId)}/${encodeURIComponent(poctId)}/batal`, { alasan });
  emitRecordChange(kunjunganId, "order");
  return data;
}

export async function getPoctOrder(labOrderId: string, signal?: AbortSignal): Promise<PoctDTO[]> {
  const { data } = await api.get<PoctOrderDTO>(`/lab/orders/${encodeURIComponent(labOrderId)}/poct`, { signal });
  return data.hasil;
}
