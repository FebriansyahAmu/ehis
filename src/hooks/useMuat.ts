import { useCallback, useEffect, useRef, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";

export function useMuat<T>(ambil: (signal: AbortSignal) => Promise<T>, awal: T | null = null) {
  const [data, setData] = useState<T | null>(awal);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [segar, setSegar] = useState(false);
  const terkini = useRef<T | null>(awal);
  const berjalan = useRef<AbortController | null>(null);

  const muat = useCallback(async () => {
    berjalan.current?.abort();
    const kontrol = new AbortController();
    berjalan.current = kontrol;
    setMemuat(true);
    try {
      const baru = await ambil(kontrol.signal);
      if (kontrol.signal.aborted) return;
      terkini.current = baru;
      setData(baru);
      setSegar(true);
      setGalat(null);
    } catch (e) {
      if (!kontrol.signal.aborted) setGalat(pesanGalat(e));
    } finally {
      if (berjalan.current === kontrol) {
        berjalan.current = null;
        setMemuat(false);
      }
    }
  }, [ambil]);

  useEffect(() => {
    const mulai = window.setTimeout(() => void muat(), 0);
    return () => {
      window.clearTimeout(mulai);
      berjalan.current?.abort();
    };
  }, [muat]);

  return { data, terkini, galat, memuat, segar, muat };
}

export type Muatan<T> = Pick<ReturnType<typeof useMuat<T>>, "data" | "terkini" | "muat">;
