import { useCallback, useState } from "react";

export interface PermintaanTab {
  id: string;
}

export function usePermintaanTab() {
  const [diminta, setDiminta] = useState<PermintaanTab | null>(null);
  const minta = useCallback((id: string) => setDiminta({ id }), []);
  return { diminta, minta };
}

export function useBukaTabDiminta(diminta: PermintaanTab | null, buka: (id: string) => void): void {
  const [terakhir, setTerakhir] = useState(diminta);
  if (diminta === terakhir) return;
  setTerakhir(diminta);
  if (diminta) buka(diminta.id);
}
