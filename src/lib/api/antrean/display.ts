import { api, buildUrl } from "@/lib/api/client";
import type { DisplayDTO, JadwalDisplayDTO, PoliDisplayDTO, SuaraQuery } from "@/lib/schemas/antrean/display";

const UMUM = "/antrean/display";
const POLI = "/antrean/display/poli";
const FARMASI = "/antrean/display/farmasi";

export interface SaringPoli {
  poli: string;
}

export async function getDisplay(signal?: AbortSignal): Promise<DisplayDTO> {
  return (await api.get<DisplayDTO>(UMUM, { signal })).data;
}

export async function getDisplayPoli(saring: SaringPoli, signal?: AbortSignal): Promise<DisplayDTO> {
  return (await api.get<DisplayDTO>(POLI, { query: { ...saring }, signal })).data;
}

export async function getDisplayFarmasi(signal?: AbortSignal): Promise<DisplayDTO> {
  return (await api.get<DisplayDTO>(FARMASI, { signal })).data;
}

export async function getPoliDisplay(signal?: AbortSignal): Promise<PoliDisplayDTO[]> {
  return (await api.get<PoliDisplayDTO[]>(`${POLI}/daftar`, { signal })).data;
}

export async function getJadwalDisplay(signal?: AbortSignal): Promise<JadwalDisplayDTO[]> {
  return (await api.get<JadwalDisplayDTO[]>(`${UMUM}/jadwal`, { signal })).data;
}

export async function getSuaraPanggilan(suara: Partial<SuaraQuery>, signal?: AbortSignal): Promise<ArrayBuffer> {
  const { blob } = await api.berkas(`${UMUM}/suara`, { query: { ...suara }, signal });
  return blob.arrayBuffer();
}

export const bukaSiaranDisplay = (): EventSource => new EventSource(buildUrl(`${UMUM}/siaran`));

export const bukaSiaranFarmasi = (): EventSource => new EventSource(buildUrl(`${FARMASI}/siaran`));

export const bukaSiaranPoli = (saring: SaringPoli): EventSource =>
  new EventSource(buildUrl(`${POLI}/siaran`, { ...saring }));
