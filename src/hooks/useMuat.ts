import { useCallback, useEffect, useRef, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";

export type Ambil<T> = (signal: AbortSignal, lama: T | null, latar: boolean) => Promise<T>;

export function useMuat<T>(ambil: Ambil<T>, awal: T | null = null) {
  const [data, setData] = useState<T | null>(awal);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [segar, setSegar] = useState(false);
  const terkini = useRef<T | null>(awal);
  const berjalan = useRef<AbortController | null>(null);

  const pasang = useCallback((nilai: T) => {
    terkini.current = nilai;
    setData(nilai);
  }, []);

  const ganti = useCallback((nilai: T): boolean => {
    const memutus = berjalan.current !== null;
    berjalan.current?.abort();
    pasang(nilai);
    return memutus;
  }, [pasang]);

  const jalankan = useCallback(async (latar: boolean) => {
    if (latar && berjalan.current) return;
    berjalan.current?.abort();
    const kontrol = new AbortController();
    berjalan.current = kontrol;
    setMemuat(true);
    try {
      const baru = await ambil(kontrol.signal, terkini.current, latar);
      if (kontrol.signal.aborted) return;
      pasang(baru);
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
  }, [ambil, pasang]);

  const muat = useCallback(() => jalankan(false), [jalankan]);
  const segarkan = useCallback(() => jalankan(true), [jalankan]);

  useEffect(() => {
    const mulai = window.setTimeout(() => void muat(), 0);
    return () => {
      window.clearTimeout(mulai);
      berjalan.current?.abort();
    };
  }, [muat]);

  return { data, terkini, galat, memuat, segar, muat, segarkan, ganti };
}

export type Muatan<T> = Pick<ReturnType<typeof useMuat<T>>, "data" | "terkini" | "muat">;
