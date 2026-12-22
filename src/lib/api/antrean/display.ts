import { api } from "@/lib/api/client";
import type { DisplayDTO, DisplayQuery } from "@/lib/schemas/antrean/display";

export async function getDisplay(query: Partial<DisplayQuery> = {}, signal?: AbortSignal): Promise<DisplayDTO> {
  return (await api.get<DisplayDTO>("/antrean/display", { query, signal })).data;
}
