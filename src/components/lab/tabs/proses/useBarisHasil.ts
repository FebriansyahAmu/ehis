import { useCallback } from "react";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { getLabTestParams } from "@/lib/api/lab/labCatalog";
import { samaIsi } from "@/lib/draf/gabungIsian";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { susunBaris } from "@/lib/lab/aturanHasil";
import { hitungUmur } from "@/lib/pasien/usia";
import { localYmd } from "@/lib/time/localTime";
import type { HasilItem, LabOrder } from "../../labShared";

const INGATAN_BARIS = makeIngatan<HasilItem[]>({ maks: 8 });

export function useBarisHasil(order: LabOrder) {
  const ambil = useCallback(async (signal: AbortSignal, lama: HasilItem[] | null) => {
    const ids = [...new Set(order.items.flatMap(({ labTestId }) => labTestId ?? []))];
    const baru = susunBaris(order.items, await getLabTestParams(ids, signal), {
      gender: order.gender,
      umur: hitungUmur(order.tanggalLahir, localYmd(order.timestamps.terima ?? order.timestamps.order ?? new Date())),
    });
    return lama && samaIsi(lama, baru) ? lama : baru;
  }, [order]);

  return useMuatIngat(INGATAN_BARIS, order.id, ambil);
}
