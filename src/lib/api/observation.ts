import { api } from "@/lib/api/client";
import type { Halaman } from "@/lib/daftar/halaman";
import type { KoreksiObservasiInput, ObservationDTO, ObservationInput, RingkasVitalDTO } from "@/lib/schemas/observation";

export type { AcuanVital, KoreksiObservasiInput, ObservationDTO, ObservationInput, RingkasVitalDTO } from "@/lib/schemas/observation";

const alamat = (kunjunganId: string, sisa = "") => `/kunjungan/${encodeURIComponent(kunjunganId)}/observasi${sisa}`;

export async function halamanObservasi(
  kunjunganId: string, query: { limit: number; cursor?: string }, signal?: AbortSignal,
): Promise<Halaman<ObservationDTO>> {
  const { data, meta } = await api.get<ObservationDTO[]>(alamat(kunjunganId), { query, signal });
  return { items: data, cursor: (meta as { cursor?: string | null } | undefined)?.cursor ?? null };
}

export async function getRingkasVital(kunjunganId: string, signal?: AbortSignal): Promise<RingkasVitalDTO> {
  const { data } = await api.get<RingkasVitalDTO>(alamat(kunjunganId, "/ringkas"), { signal });
  return data;
}

export async function recordObservasi(kunjunganId: string, input: ObservationInput, idempotencyKey?: string): Promise<ObservationDTO> {
  const { data } = await api.post<ObservationDTO>(alamat(kunjunganId), input, { idempotencyKey });
  return data;
}

export async function koreksiObservasi(
  kunjunganId: string, observasiId: string, input: KoreksiObservasiInput, idempotencyKey?: string,
): Promise<ObservationDTO> {
  const { data } = await api.post<ObservationDTO>(alamat(kunjunganId, `/${encodeURIComponent(observasiId)}/koreksi`), input, { idempotencyKey });
  return data;
}
