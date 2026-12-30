import { useCallback, useState } from "react";
import { useMuat, type Ambil } from "@/hooks/useMuat";
import type { Ingatan } from "@/lib/ingatan/ingatan";

export function useMuatIngat<T>(ingatan: Ingatan<T>, kunci: string, ambil: Ambil<T>) {
  const [awal] = useState(() => ingatan.ambil(kunci));

  const ambilLaluIngat = useCallback<Ambil<T>>(
    async (signal, lama, latar) => {
      const hasil = await ambil(signal, lama, latar);
      if (!signal.aborted) ingatan.simpan(kunci, hasil);
      return hasil;
    },
    [ingatan, kunci, ambil],
  );

  const { ganti, ...muatan } = useMuat(ambilLaluIngat, awal);

  const gantiLaluIngat = useCallback(
    (nilai: T): boolean => {
      ingatan.simpan(kunci, nilai);
      return ganti(nilai);
    },
    [ingatan, kunci, ganti],
  );

  return { ...muatan, ganti: gantiLaluIngat };
}
