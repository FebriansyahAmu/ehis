import { api } from "@/lib/api/client";
import type { LabOrderDTO } from "@/lib/schemas/lab/labOrder";
import type { TambahanLabBody, TambahanLabDTO } from "@/lib/schemas/lab/tambahan";

const alamat = (labOrderId: string) => `/lab/orders/${encodeURIComponent(labOrderId)}/tambahan`;

export async function getTambahanLab(labOrderId: string, signal?: AbortSignal): Promise<TambahanLabDTO> {
  const { data } = await api.get<TambahanLabDTO>(alamat(labOrderId), { signal });
  return data;
}

export async function buatTambahanLab(labOrderId: string, isi: TambahanLabBody, idempotencyKey: string): Promise<LabOrderDTO> {
  const { data } = await api.post<LabOrderDTO>(alamat(labOrderId), isi, { idempotencyKey });
  return data;
}
