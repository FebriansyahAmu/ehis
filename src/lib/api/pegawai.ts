// API master/pegawai (browser). Tipe DI-REUSE dari schema server (`import type` → nol
// kode server ter-bundle, kontrak FE↔BE selalu selaras). Endpoint: /api/v1/master/pegawai.

import { api } from "@/lib/api/client";
import type {
  CreatePegawaiInput, UpdatePegawaiInput, PegawaiDTO, PegawaiListItemDTO,
} from "@/lib/schemas/pegawai";

export type { PegawaiDTO, PegawaiListItemDTO, UpdatePegawaiInput };

export async function createPegawai(input: CreatePegawaiInput, signal?: AbortSignal): Promise<PegawaiDTO> {
  const { data } = await api.post<PegawaiDTO>("/master/pegawai", input, { signal });
  return data;
}

/** GET /master/pegawai/:id — detail lengkap (NIK tetap masked). */
export async function getPegawai(id: string, signal?: AbortSignal): Promise<PegawaiDTO> {
  const { data } = await api.get<PegawaiDTO>(`/master/pegawai/${encodeURIComponent(id)}`, { signal });
  return data;
}

/** PATCH /master/pegawai/:id — ubah data pegawai (kirim expectedVersion utk guard). */
export async function updatePegawai(
  id: string,
  input: UpdatePegawaiInput,
  signal?: AbortSignal,
): Promise<PegawaiDTO> {
  const { data } = await api.patch<PegawaiDTO>(`/master/pegawai/${encodeURIComponent(id)}`, input, { signal });
  return data;
}

export interface ListPegawaiParams {
  q?: string;
  status?: string;
  profesi?: string; // exact (mis. "Perawat") — picker tenaga
  aktif?: "true" | "false";
  akun?: "belum";
  cursor?: string;
  limit?: number;
}

/** GET /master/pegawai — list/cari (cursor pagination). */
export async function listPegawai(
  params: ListPegawaiParams = {},
  signal?: AbortSignal,
): Promise<{ items: PegawaiListItemDTO[]; cursor: string | null }> {
  const { data, meta } = await api.get<PegawaiListItemDTO[]>("/master/pegawai", { query: { ...params }, signal });
  const cursor = (meta as { cursor?: string | null } | undefined)?.cursor ?? null;
  return { items: data, cursor };
}
