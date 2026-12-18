// API tanggal pulang SEP rawat inap (browser) — tab Pasien Pulang RI → Surat Kontrol.
// Tipe DI-REUSE dari schema server. Endpoint: /api/v1/kunjungan/:id/sep/tgl-pulang (GET/PUT).

import { api } from "@/lib/api/client";
import type { PulangSepDTO, UpdateTglPulangInput } from "@/lib/schemas/sep/tglPulang";

export type { PulangSepDTO, UpdateTglPulangInput };

const url = (k: string) => `/kunjungan/${encodeURIComponent(k)}/sep/tgl-pulang`;

/** GET — status langkah pulang (kunjungan selesai · tanggal pulang SEP) + gerbang surat kontrol. */
export async function getPulangSep(kunjunganId: string, signal?: AbortSignal): Promise<PulangSepDTO> {
  const { data } = await api.get<PulangSepDTO>(url(kunjunganId), { signal });
  return data;
}

/** PUT — kirim tanggal pulang ke V-Claim (SEP/2.0/updtglplg); tanggal & status diturunkan server. */
export async function updatePulangSep(
  kunjunganId: string, input: UpdateTglPulangInput, signal?: AbortSignal,
): Promise<PulangSepDTO> {
  const { data } = await api.put<PulangSepDTO>(url(kunjunganId), input, { signal });
  return data;
}
