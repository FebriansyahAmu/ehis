import { useCallback } from "react";
import { useMuat } from "@/hooks/useMuat";
import { batalkanPoct, catatPoct, getPoct } from "@/lib/api/lab/poct";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import type { PoctBody, PoctDTO } from "@/lib/schemas/lab/poct";
import { gabungHasil } from "./isianPoct";

export function usePoct(kunjunganId: string) {
  const ambil = useCallback((signal: AbortSignal) => getPoct(kunjunganId, signal), [kunjunganId]);
  const { data, terkini, galat, muat, ganti } = useMuat(ambil);

  function pasang(baru: PoctDTO) {
    const lama = terkini.current;
    if (lama && ganti({ ...lama, hasil: gabungHasil(lama.hasil, baru) })) void muat();
  }

  async function catat(isi: PoctBody): Promise<void> {
    pasang(await kirimSekali(`poct:${kunjunganId}`, isi, (input, id) => catatPoct(kunjunganId, input, id)));
  }

  async function batalkan(id: string, alasan: string): Promise<void> {
    pasang(await batalkanPoct(kunjunganId, id, alasan));
  }

  return { data, galat, muat, catat, batalkan };
}
