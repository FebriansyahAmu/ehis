import { useCallback, useState } from "react";
import { SEMUA, type SaringanPeta } from "@/lib/ruangan/petaBed";

type AwalPeta = Pick<SaringanPeta, "kelompok" | "status">;

export interface KeadaanPeta extends AwalPeta {
  buka: boolean;
  kunci: number;
}

const AWAL: AwalPeta = { kelompok: SEMUA, status: SEMUA };

export function usePetaBed() {
  const [peta, setPeta] = useState<KeadaanPeta>({ ...AWAL, buka: false, kunci: 0 });
  const bukaPeta = useCallback((awal: Partial<AwalPeta> = {}) => setPeta(({ kunci }) => ({ ...AWAL, ...awal, buka: true, kunci: kunci + 1 })), []);
  const onOpenChange = useCallback((buka: boolean) => setPeta((p) => ({ ...p, buka })), []);
  return { peta, bukaPeta, onOpenChange };
}
