import { api } from "@/lib/api/client";
import type { AturPinInput, StatusPinDTO } from "@/lib/schemas/pin/pin";

export async function getStatusPin(signal?: AbortSignal): Promise<StatusPinDTO> {
  const { data } = await api.get<StatusPinDTO>("/auth/pin", { signal });
  return data;
}

export async function aturPin(input: AturPinInput): Promise<StatusPinDTO> {
  const { data } = await api.put<StatusPinDTO>("/auth/pin", input);
  return data;
}
