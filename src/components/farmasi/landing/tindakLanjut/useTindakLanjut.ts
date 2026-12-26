import { useCallback } from "react";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuat } from "@/hooks/useMuat";
import { getIsiTroli } from "@/lib/api/farmasi/penggantian";
import { listPengembalianMasuk } from "@/lib/api/pengembalian/pengembalian";
import type { PengembalianMasukDTO } from "@/lib/schemas/pengembalian/pengembalian";
import type { IsiTroliDTO } from "@/lib/schemas/resep/penggantian";

const SEGARKAN_MS = 60_000;

export interface DataTindakLanjut {
  troli: IsiTroliDTO;
  pengembalian: PengembalianMasukDTO[];
}

export function useTindakLanjut() {
  const ambil = useCallback(async (signal: AbortSignal, _: DataTindakLanjut | null, latar: boolean): Promise<DataTindakLanjut> => {
    const [troli, pengembalian] = await Promise.all([getIsiTroli(signal, latar), listPengembalianMasuk(signal, latar)]);
    return { troli, pengembalian };
  }, []);
  const muatan = useMuat(ambil);
  useBerkala(muatan.segarkan, SEGARKAN_MS);
  return muatan;
}
