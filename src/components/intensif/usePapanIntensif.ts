import { useCallback } from "react";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { getPapanIntensif } from "@/lib/api/intensif/papan";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { PapanIntensifDTO } from "@/lib/schemas/intensif/papan";

const SEGARKAN_MS = 60_000;
const KUNCI = "papan";

interface MuatanPapan {
  papan: PapanIntensifDTO;
  pada: number;
}

const INGATAN = makeIngatan<MuatanPapan>({ maks: 1 });

export function usePapanIntensif() {
  const ambil = useCallback(
    async (signal: AbortSignal, _: MuatanPapan | null, latar: boolean): Promise<MuatanPapan> => ({
      papan: await getPapanIntensif(signal, latar),
      pada: Date.now(),
    }),
    [],
  );
  const muatan = useMuatIngat(INGATAN, KUNCI, ambil);
  useBerkala(muatan.segarkan, SEGARKAN_MS);
  return muatan;
}
