import { api, buildUrl } from "@/lib/api/client";
import type { DisplayDTO, JadwalDisplayDTO } from "@/lib/schemas/antrean/display";

export async function getDisplay(signal?: AbortSignal): Promise<DisplayDTO> {
  return (await api.get<DisplayDTO>("/antrean/display", { signal })).data;
}

export async function getJadwalDisplay(signal?: AbortSignal): Promise<JadwalDisplayDTO[]> {
  return (await api.get<JadwalDisplayDTO[]>("/antrean/display/jadwal", { signal })).data;
}

export async function getSuaraPanggilan(panggilan: string | undefined, signal?: AbortSignal): Promise<ArrayBuffer> {
  const { blob } = await api.berkas("/antrean/display/suara", { query: { panggilan }, signal });
  return blob.arrayBuffer();
}

export const bukaSiaranDisplay = (): EventSource => new EventSource(buildUrl("/antrean/display/siaran"));
