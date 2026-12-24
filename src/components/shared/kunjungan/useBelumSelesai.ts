import { useBerkala } from "@/hooks/useBerkala";
import { useMuat } from "@/hooks/useMuat";
import { listRjBelumSelesai } from "@/lib/api/kunjungan";
import type { BelumSelesai } from "@/lib/kunjungan/belumSelesai";

const JEDA_MS = 5 * 60_000;

const tidakDimuat = () => Promise.resolve(null);

export function useBelumSelesai(dimuat = true) {
  const muatan = useMuat<BelumSelesai | null>(dimuat ? listRjBelumSelesai : tidakDimuat);
  useBerkala(muatan.muat, JEDA_MS);
  return muatan;
}
