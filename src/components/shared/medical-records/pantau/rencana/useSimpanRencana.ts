import { useCallback } from "react";
import { simpanRencanaPantau } from "@/lib/api/intensif/rencanaPantau";
import { kirimPasti, perluMuatUlang } from "@/lib/draf/kirimPasti";
import type { SimpanRencanaInput } from "@/lib/schemas/intensif/rencanaPantau";

export type SimpanRencana = (input: SimpanRencanaInput) => Promise<void>;

export function useSimpanRencana(kunjunganId: string, muat: () => unknown): SimpanRencana {
  return useCallback(async (input) => {
    try {
      await kirimPasti(`rencana-pantau:${kunjunganId}`, input, (isi, idPermintaan) => simpanRencanaPantau(kunjunganId, isi, idPermintaan));
    } catch (e) {
      if (perluMuatUlang(e)) muat();
      throw e;
    }
  }, [kunjunganId, muat]);
}
