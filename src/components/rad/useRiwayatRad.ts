import { useCallback } from "react";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { listRadWorklist } from "@/lib/api/rad/radOrder";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { RadOrderDetailDTO, RadOrderWorklistDTO } from "@/lib/schemas/rad/radOrder";
import { dibatalkan, type RiwayatRad } from "./detail/radDetail";

const INGATAN_RIWAYAT = makeIngatan<readonly RadOrderWorklistDTO[]>({ maks: 8 });

export function useRiwayatRad({ id, noRM }: Pick<RadOrderDetailDTO, "id" | "noRM">): { riwayat: RiwayatRad; muat: () => Promise<void> } {
  const ambil = useCallback(async (signal: AbortSignal) => {
    const semua = await listRadWorklist({ noRM }, signal);
    return semua
      .filter((o) => o.id !== id && !dibatalkan(o.status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [id, noRM]);

  const { data, galat, muat } = useMuatIngat(INGATAN_RIWAYAT, id, ambil);
  return { riwayat: data ?? (galat ? "galat" : null), muat };
}
