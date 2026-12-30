import { api } from "@/lib/api/client";
import type { PapanIntensifDTO } from "@/lib/schemas/intensif/papan";

export async function getPapanIntensif(signal?: AbortSignal, latar = false): Promise<PapanIntensifDTO> {
  return (await api.get<PapanIntensifDTO>("/intensif/papan", { signal, tanpaPulihSesi: latar })).data;
}
