import { useEffect, useRef } from "react";

export function useSaatBerubah(nilai: unknown, aksi: () => unknown): void {
  const lama = useRef(nilai);

  useEffect(() => {
    if (Object.is(lama.current, nilai)) return;
    lama.current = nilai;
    aksi();
  }, [nilai, aksi]);
}
