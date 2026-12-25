import { api } from "@/lib/api/client";
import type { SaringanTagihan } from "@/lib/billing/saringanTagihan";
import type { Halaman } from "@/lib/daftar/halaman";
import type { BillingKunjunganRowDTO, RingkasanTagihanDTO } from "@/lib/schemas/billing/projection";

export type { AngkaTagihan, BillingKunjunganRowDTO, RingkasanTagihanDTO } from "@/lib/schemas/billing/projection";

export async function cariTagihan(
  params: SaringanTagihan & { limit?: number; cursor?: string },
  signal?: AbortSignal,
): Promise<Halaman<BillingKunjunganRowDTO>> {
  const { data, meta } = await api.get<BillingKunjunganRowDTO[]>("/billing/kunjungan", { query: { ...params }, signal });
  return { items: data, cursor: (meta as { cursor?: string | null } | undefined)?.cursor ?? null };
}

export async function getRingkasanTagihan(
  params: SaringanTagihan & { terbesar?: number },
  signal?: AbortSignal,
): Promise<RingkasanTagihanDTO> {
  const { data } = await api.get<RingkasanTagihanDTO>("/billing/kunjungan/ringkasan", { query: { ...params }, signal });
  return data;
}
