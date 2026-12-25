import { useCallback } from "react";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { getLabTestParams } from "@/lib/api/lab/labCatalog";
import { samaIsi } from "@/lib/draf/gabungIsian";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { buildHasilFromCatalog, type HasilItem, type LabOrder } from "../../labShared";

const INGATAN_BARIS = makeIngatan<HasilItem[]>({ maks: 8 });

export function useBarisHasil(order: LabOrder) {
  const ambil = useCallback(async (signal: AbortSignal, lama: HasilItem[] | null) => {
    const ids = [...new Set(order.items.flatMap(({ labTestId }) => labTestId ?? []))];
    const baru = buildHasilFromCatalog(order, await getLabTestParams(ids, signal));
    return lama && samaIsi(lama, baru) ? lama : baru;
  }, [order]);

  return useMuatIngat(INGATAN_BARIS, order.id, ambil);
}
