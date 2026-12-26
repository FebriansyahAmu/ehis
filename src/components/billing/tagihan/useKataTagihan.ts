import { useKataCari } from "@/hooks/useKataCari";
import { MAKS_KATA, MIN_KATA } from "@/lib/billing/saringanTagihan";

const BATAS = { min: MIN_KATA, maks: MAKS_KATA };

export const useKataTagihan = (teks: string) => useKataCari(teks, BATAS);
