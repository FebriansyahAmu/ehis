import { api } from "@/lib/api/client";
import type { TrenLabDTO } from "@/lib/schemas/lab/trenLab";

export async function getTrenLab(labOrderId: string, signal?: AbortSignal): Promise<TrenLabDTO> {
  const { data } = await api.get<TrenLabDTO>(`/lab/orders/${encodeURIComponent(labOrderId)}/tren`, { signal });
  return data;
}
