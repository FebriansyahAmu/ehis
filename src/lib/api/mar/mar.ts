// API MAR (browser) — tab MAR RI. Tipe DI-REUSE dari schema server.
// Endpoint: /api/v1/kunjungan/:id/mar (GET agregat · POST catat pemberian).

import { api } from "@/lib/api/client";
import { emitRecordChange } from "@/lib/realtime/recordBus";
import type { KonfirmasiDosisInput, MarEntryInput, MarDTO, MarObatDTO, MarEntryDTO, TempatObatDTO } from "@/lib/schemas/mar/mar";
import type { BuktiPetugasDTO, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import type { InstruksiObatDTO, InstruksiObatInput } from "@/lib/schemas/resep/resep";

export type { MarEntryInput, MarDTO, MarObatDTO, MarEntryDTO };

const base = (k: string) => `/kunjungan/${encodeURIComponent(k)}/mar`;

/** GET — agregat { items (obat dari resep), entries (latest-wins per slot) }. */
export async function getMar(kunjunganId: string, signal?: AbortSignal, tanpaPulihSesi = false): Promise<MarDTO> {
  const { data } = await api.get<MarDTO>(base(kunjunganId), { signal, tanpaPulihSesi });
  return data;
}

export async function listTempatMar(kunjunganId: string, resepItemId: string, signal?: AbortSignal): Promise<TempatObatDTO[]> {
  const { data } = await api.get<TempatObatDTO[]>(`${base(kunjunganId)}/tempat`, { query: { resepItemId }, signal });
  return data;
}

export async function listVerifikatorMar(kunjunganId: string, signal?: AbortSignal): Promise<PetugasPilihanDTO[]> {
  const { data } = await api.get<PetugasPilihanDTO[]>(`${base(kunjunganId)}/petugas`, { signal });
  return data;
}

export async function konfirmasiPetugasMar(kunjunganId: string, input: KonfirmasiDosisInput): Promise<BuktiPetugasDTO> {
  const { data } = await api.post<BuktiPetugasDTO>(`${base(kunjunganId)}/petugas`, input);
  return data;
}

export async function catatInstruksiObat(kunjunganId: string, input: InstruksiObatInput, idempotencyKey: string): Promise<InstruksiObatDTO> {
  const { data } = await api.post<InstruksiObatDTO>(`${base(kunjunganId)}/instruksi`, input, { idempotencyKey });
  emitRecordChange(kunjunganId, "order");
  return data;
}

export async function addMarEntry(kunjunganId: string, input: MarEntryInput, idempotencyKey: string): Promise<MarEntryDTO> {
  const { data } = await api.post<MarEntryDTO>(base(kunjunganId), input, { idempotencyKey });
  if (input.volume !== undefined || input.menggantikan) emitRecordChange(kunjunganId, "cairan");
  return data;
}
