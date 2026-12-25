import { useCallback, useEffect, useRef, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import type { Ambil } from "@/hooks/useMuat";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { muatDaftar, muatLanjutan, type DaftarHalaman, type SumberHalaman } from "@/lib/daftar/halaman";
import type { Ingatan } from "@/lib/ingatan/ingatan";
import { toast } from "@/lib/ui/toastStore";

export function useDaftarHalaman<T>(ingatan: Ingatan<DaftarHalaman<T>>, layar: string, sumber: SumberHalaman<T>) {
  const [menambah, setMenambah] = useState(false);
  const tambahan = useRef<AbortController | null>(null);
  const ambil = useCallback<Ambil<DaftarHalaman<T>>>((signal, lama) => muatDaftar(sumber, lama, signal), [sumber]);
  const { data: daftar, terkini, galat, memuat, muat, ganti } = useMuatIngat(ingatan, layar, ambil);
  const sesuai = daftar?.kunci === sumber.kunci;

  useEffect(() => () => tambahan.current?.abort(), [sumber]);

  async function muatLagi(): Promise<void> {
    const dasar = terkini.current;
    if (!dasar?.cursor || menambah || memuat || !sesuai) return;
    const kontrol = new AbortController();
    tambahan.current = kontrol;
    setMenambah(true);
    try {
      const lanjutan = await muatLanjutan(sumber, dasar, kontrol.signal);
      if (!kontrol.signal.aborted && terkini.current === dasar) ganti(lanjutan);
    } catch (e) {
      if (!kontrol.signal.aborted) toast.error(`Gagal memuat ${sumber.sebutan} berikutnya`, pesanGalat(e));
    } finally {
      setMenambah(false);
    }
  }

  return {
    daftar,
    terkini,
    galat,
    memuat,
    sesuai,
    mencari: !sesuai && (memuat || galat === null),
    muat,
    muatLagi,
    menambah,
  };
}
