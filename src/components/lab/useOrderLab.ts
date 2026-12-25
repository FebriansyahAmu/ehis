import { useCallback } from "react";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { ApiError } from "@/lib/api/client";
import { getLabOrder } from "@/lib/api/lab/labOrder";
import { getLabResult } from "@/lib/api/lab/labResult";
import { samaIsi } from "@/lib/draf/gabungIsian";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { mapDbLabOrder, pasangHasil, type LabOrder } from "./labShared";

interface DataOrder {
  order: LabOrder | null;
}

const INGATAN_ORDER = makeIngatan<DataOrder>({ maks: 8 });

async function ambilOrder(id: string, signal: AbortSignal): Promise<LabOrder | null> {
  try {
    const [order, hasil] = await Promise.all([getLabOrder(id, signal), getLabResult(id, signal)]);
    return pasangHasil(mapDbLabOrder(order), hasil);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export function useOrderLab(id: string) {
  const ambil = useCallback(async (signal: AbortSignal, lama: DataOrder | null): Promise<DataOrder> => {
    const baru = { order: await ambilOrder(id, signal) };
    return lama && samaIsi(lama, baru) ? lama : baru;
  }, [id]);

  return useMuatIngat(INGATAN_ORDER, id, ambil);
}
