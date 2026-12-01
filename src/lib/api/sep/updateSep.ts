// API Update SEP (browser) — tab Update SEP detail kunjungan. Tipe DI-REUSE dari schema server.
// Endpoint: PATCH /api/v1/kunjungan/:id/sep (V-Claim SEP/2.0/update → bpjs.SEP).

import { api } from "@/lib/api/client";
import type { SepDTO } from "@/lib/schemas/kunjungan";
import type { UpdateSepInput } from "@/lib/schemas/sep/updateSep";
import { emitRecordChange } from "@/lib/realtime/recordBus";

export type { SepDTO, UpdateSepInput };

/** PATCH /kunjungan/:id/sep — perbarui SEP terbit; kembalikan SEP terbaru (versi baru). */
export async function updateSepKunjungan(
  kunjunganId: string,
  input: UpdateSepInput,
  signal?: AbortSignal,
): Promise<{ data: SepDTO; message?: string }> {
  const r = await api.patch<SepDTO>(`/kunjungan/${encodeURIComponent(kunjunganId)}/sep`, input, { signal });
  emitRecordChange(kunjunganId, "order"); // SEP berubah → segarkan widget terkait (header, rujukan)
  return { data: r.data, message: r.message };
}
