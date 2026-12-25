import { useCallback } from "react";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { ApiError } from "@/lib/api/client";
import { getFarmasiResep } from "@/lib/api/resep/resep";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { antreanTanpaNomor } from "./antrean/antreanTanpaNomor";
import { mapDbResepOrder, type FarmasiOrder } from "./farmasiShared";

interface DataOrder {
  order: FarmasiOrder | null;
  tanpaNomor: AntreanDTO | null;
}

const INGATAN_ORDER = makeIngatan<DataOrder>({ maks: 8 });

export function useOrderFarmasi(id: string) {
  const ambil = useCallback(async (signal: AbortSignal): Promise<DataOrder> => {
    try {
      const order = mapDbResepOrder(await getFarmasiResep(id, signal));
      return { order, tanpaNomor: await antreanTanpaNomor(order, signal) };
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return { order: null, tanpaNomor: null };
      throw e;
    }
  }, [id]);

  const { ganti, ...muatan } = useMuatIngat(INGATAN_ORDER, id, ambil);
  const gantiOrder = useCallback((order: FarmasiOrder) => ganti({ order, tanpaNomor: null }), [ganti]);

  return { ...muatan, gantiOrder };
}
