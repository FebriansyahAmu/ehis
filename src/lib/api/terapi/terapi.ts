// API tab Terapi (browser) — IGD/RI/RJ. Tipe DI-REUSE dari schema server.
// /api/v1/kunjungan/:id/terapi (GET · POST) + /:itemId (DELETE) + /:itemId/akhiri (POST)
// + /:itemId/catatan (POST) + /:itemId/catatan/:catatanId (DELETE).

import { api } from "@/lib/api/client";
import type {
  AkhiriTerapiInput, BuatTerapiInput, CatatTerapiInput, CatatanTerapiDTO, HapusInput, TerapiDTO, TerapiStateDTO,
} from "@/lib/schemas/terapi/terapi";

export type { AkhiriTerapiInput, BuatTerapiInput, CatatTerapiInput, CatatanTerapiDTO, HapusInput, TerapiDTO, TerapiStateDTO };

const base = (k: string) => `/kunjungan/${encodeURIComponent(k)}/terapi`;
const item = (k: string, id: string) => `${base(k)}/${encodeURIComponent(id)}`;

export async function getTerapi(kunjunganId: string, signal?: AbortSignal): Promise<TerapiStateDTO> {
  const { data } = await api.get<TerapiStateDTO>(base(kunjunganId), { signal });
  return data;
}

export async function buatTerapi(kunjunganId: string, input: BuatTerapiInput): Promise<TerapiDTO> {
  const { data } = await api.post<TerapiDTO>(base(kunjunganId), input);
  return data;
}

export async function catatTerapi(kunjunganId: string, itemId: string, input: CatatTerapiInput): Promise<TerapiDTO> {
  const { data } = await api.post<TerapiDTO>(`${item(kunjunganId, itemId)}/catatan`, input);
  return data;
}

export async function hapusCatatanTerapi(kunjunganId: string, itemId: string, catatanId: string, input: HapusInput): Promise<TerapiDTO> {
  const { data } = await api.del<TerapiDTO>(`${item(kunjunganId, itemId)}/catatan/${encodeURIComponent(catatanId)}`, { body: input });
  return data;
}

export async function akhiriTerapi(kunjunganId: string, itemId: string, input: AkhiriTerapiInput): Promise<TerapiDTO> {
  const { data } = await api.post<TerapiDTO>(`${item(kunjunganId, itemId)}/akhiri`, input);
  return data;
}

export async function hapusTerapi(kunjunganId: string, itemId: string, input: HapusInput): Promise<void> {
  await api.del<null>(item(kunjunganId, itemId), { body: input });
}
