import { useMemo } from "react";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { aturanDari, type AturanShift } from "@/lib/shift/jamShift";

export function useAturanShift(): AturanShift {
  const { shift } = useRsProfil();
  return useMemo(() => aturanDari(shift), [shift]);
}
