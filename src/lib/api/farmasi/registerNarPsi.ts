// API Register Narkotika & Psikotropika (browser) — laporan bulanan read-only.
// Endpoint: GET /api/v1/farmasi/register-np?bulan=YYYY-MM&lokasiId=

import { api } from "@/lib/api/client";
import type { RegisterNarPsiDTO, RegisterNarPsiQuery } from "@/lib/schemas/farmasi/registerNarPsi";

export type {
  RegisterNarPsiDTO, RegisterNpObatDTO, RegisterNpMutasiDTO, RegisterNpResepDTO, NarPsiKategori,
} from "@/lib/schemas/farmasi/registerNarPsi";

export async function getRegisterNarPsi(query: RegisterNarPsiQuery, signal?: AbortSignal): Promise<RegisterNarPsiDTO> {
  const { data } = await api.get<RegisterNarPsiDTO>("/farmasi/register-np", {
    query: { bulan: query.bulan, lokasiId: query.lokasiId },
    signal,
  });
  return data;
}
