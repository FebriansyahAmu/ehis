// API implementasi keperawatan (browser) — sub-tab Implementasi. Tipe DI-REUSE dari schema server.
// Endpoint: /api/v1/kunjungan/:id/implementasi-keperawatan (GET · POST) + /:itemId (DELETE beralasan).

import { api } from "@/lib/api/client";
import type {
  CatatImplementasiInput, HapusImplementasiInput, ImplementasiDTO, ImplementasiItemInput,
} from "@/lib/schemas/keperawatan/implementasi";

export type { CatatImplementasiInput, HapusImplementasiInput, ImplementasiDTO, ImplementasiItemInput };

const base = (k: string) => `/kunjungan/${encodeURIComponent(k)}/implementasi-keperawatan`;

/** GET — semua catatan implementasi kunjungan (terbaru dulu). */
export async function listImplementasi(kunjunganId: string, signal?: AbortSignal): Promise<ImplementasiDTO[]> {
  const { data } = await api.get<ImplementasiDTO[]>(base(kunjunganId), { signal });
  return data;
}

/** POST — catat satu sesi implementasi. Mengembalikan daftar ter-refresh. */
export async function catatImplementasi(
  kunjunganId: string, input: CatatImplementasiInput, idempotencyKey?: string,
): Promise<ImplementasiDTO[]> {
  const { data } = await api.post<ImplementasiDTO[]>(base(kunjunganId), input, { idempotencyKey });
  return data;
}

/** DELETE — hapus lunak satu catatan (salah catat), alasan wajib. */
export async function hapusImplementasi(kunjunganId: string, itemId: string, input: HapusImplementasiInput): Promise<void> {
  await api.del(`${base(kunjunganId)}/${encodeURIComponent(itemId)}`, { body: input });
}
