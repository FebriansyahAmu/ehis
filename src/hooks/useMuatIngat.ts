import { useCallback, useState } from "react";
import { useMuat } from "@/hooks/useMuat";
import type { Ingatan } from "@/lib/ingatan/ingatan";

export function useMuatIngat<T>(ingatan: Ingatan<T>, kunci: string, ambil: (signal: AbortSignal) => Promise<T>) {
  const [awal] = useState(() => ingatan.ambil(kunci));

  const ambilLaluIngat = useCallback(
    async (signal: AbortSignal) => {
      const hasil = await ambil(signal);
      ingatan.simpan(kunci, hasil);
      return hasil;
    },
    [ingatan, kunci, ambil],
  );

  return useMuat(ambilLaluIngat, awal);
}
