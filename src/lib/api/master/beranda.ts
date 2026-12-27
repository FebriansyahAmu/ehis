import { api } from "@/lib/api/client";
import type { BerandaMasterDTO } from "@/lib/schemas/master/beranda";

export async function getBerandaMaster(signal?: AbortSignal): Promise<BerandaMasterDTO> {
  const { data } = await api.get<BerandaMasterDTO>("/master/beranda", { signal });
  return data;
}
