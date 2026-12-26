// API MAR (browser) — tab MAR RI. Tipe DI-REUSE dari schema server.
// Endpoint: /api/v1/kunjungan/:id/mar (GET agregat · POST catat pemberian).

import { api } from "@/lib/api/client";
import type { MarEntryInput, MarDTO, MarObatDTO, MarEntryDTO } from "@/lib/schemas/mar/mar";
import type { PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";

export type { MarEntryInput, MarDTO, MarObatDTO, MarEntryDTO };

const base = (k: string) => `/kunjungan/${encodeURIComponent(k)}/mar`;

/** GET — agregat { items (obat dari resep), entries (latest-wins per slot) }. */
export async function getMar(kunjunganId: string, signal?: AbortSignal, tanpaPulihSesi = false): Promise<MarDTO> {
  const { data } = await api.get<MarDTO>(base(kunjunganId), { signal, tanpaPulihSesi });
  return data;
}

export async function listVerifikatorMar(kunjunganId: string, signal?: AbortSignal): Promise<PetugasPilihanDTO[]> {
  const { data } = await api.get<PetugasPilihanDTO[]>(`${base(kunjunganId)}/petugas`, { signal });
  return data;
}

export async function addMarEntry(kunjunganId: string, input: MarEntryInput, idempotencyKey: string): Promise<MarEntryDTO> {
  const { data } = await api.post<MarEntryDTO>(base(kunjunganId), input, { idempotencyKey });
  return data;
}
