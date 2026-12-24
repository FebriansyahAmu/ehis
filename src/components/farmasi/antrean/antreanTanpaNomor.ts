import { menungguTelaah, tahanTelaah } from "@/lib/antrean/farmasi/antreanFarmasi";
import { listAntrean } from "@/lib/api/antrean/antrean";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { FarmasiOrder } from "../farmasiShared";

export async function antreanTanpaNomor(
  { kunjunganId, unit, status }: FarmasiOrder,
  signal: AbortSignal,
): Promise<AntreanDTO | null> {
  if (!kunjunganId || unit !== "Rawat Jalan" || !menungguTelaah(status)) return null;
  try {
    const { items } = await listAntrean({ kunjunganId, limit: 1 }, signal);
    return items.find((antrean) => tahanTelaah(status, antrean)) ?? null;
  } catch {
    return null;
  }
}
