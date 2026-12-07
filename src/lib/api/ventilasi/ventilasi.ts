// API ventilator (browser) — tab Ventilator rekam medis IGD/RI. Tipe DI-REUSE dari schema server.
// Endpoint: /api/v1/kunjungan/:id/ventilator (GET state · POST mulai) + /:itemId (PATCH koreksi ·
// DELETE hapus lunak) + /:itemId/selesai (POST).

import { api } from "@/lib/api/client";
import type {
  HapusVentilasiInput,
  KoreksiVentilasiInput,
  MulaiVentilasiInput,
  SelesaiVentilasiInput,
  VentilasiDTO,
  VentilasiStateDTO,
} from "@/lib/schemas/ventilasi/ventilasi";

export type { HapusVentilasiInput, KoreksiVentilasiInput, MulaiVentilasiInput, SelesaiVentilasiInput, VentilasiDTO, VentilasiStateDTO };

const base = (k: string) => `/kunjungan/${encodeURIComponent(k)}/ventilator`;
const item = (k: string, id: string) => `${base(k)}/${encodeURIComponent(id)}`;

export async function getVentilasi(kunjunganId: string, signal?: AbortSignal): Promise<VentilasiStateDTO> {
  const { data } = await api.get<VentilasiStateDTO>(base(kunjunganId), { signal });
  return data;
}

export async function mulaiVentilasi(kunjunganId: string, input: MulaiVentilasiInput): Promise<VentilasiDTO> {
  const { data } = await api.post<VentilasiDTO>(base(kunjunganId), input);
  return data;
}

export async function selesaiVentilasi(kunjunganId: string, itemId: string, input: SelesaiVentilasiInput): Promise<VentilasiDTO> {
  const { data } = await api.post<VentilasiDTO>(`${item(kunjunganId, itemId)}/selesai`, input);
  return data;
}

export async function koreksiVentilasi(kunjunganId: string, itemId: string, input: KoreksiVentilasiInput): Promise<VentilasiDTO> {
  const { data } = await api.patch<VentilasiDTO>(item(kunjunganId, itemId), input);
  return data;
}

export async function hapusVentilasi(kunjunganId: string, itemId: string, input: HapusVentilasiInput): Promise<void> {
  await api.del(item(kunjunganId, itemId), { body: input });
}
