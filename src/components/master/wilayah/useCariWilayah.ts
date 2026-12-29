import { useCallback, useEffect, useState } from "react";
import { useKataCari } from "@/hooks/useKataCari";
import { useMuat } from "@/hooks/useMuat";
import { gantiParamUrl } from "@/hooks/useParamUrl";
import { cariWilayah, type HasilCariWilayahDTO } from "@/lib/api/wilayah";
import { BATAS_CARI_WILAYAH } from "@/lib/master/wilayah/cari";
import { bukaWilayah, type AlamatWilayah } from "./alamatWilayah";

export interface HasilTampil extends HasilCariWilayahDTO {
  kunci: string;
  cari: string;
}

export function useCariWilayah(alamat: AlamatWilayah) {
  const { cari, tingkat, di } = alamat;
  const kunci = [cari, tingkat, di].join("|");
  const [teks, setTeks] = useState(cari);
  const { q, cariSekarang, kurang } = useKataCari(teks, BATAS_CARI_WILAYAH);
  const [cariTerakhir, setCariTerakhir] = useState(cari);
  if (cari !== cariTerakhir) {
    setCariTerakhir(cari);
    if (cari !== q) setTeks(cari);
  }

  useEffect(() => {
    gantiParamUrl(q ? { cari: q } : { cari: null, tingkat: null, lingkup: null });
  }, [q]);

  const buka = useCallback((kode: string) => {
    setTeks("");
    bukaWilayah(kode);
  }, []);

  const ambil = useCallback(
    async (signal: AbortSignal): Promise<HasilTampil | null> =>
      cari ? { kunci, cari, ...(await cariWilayah({ q: cari, tingkat: tingkat ?? undefined, di: di ?? undefined }, signal)) } : null,
    [kunci, cari, tingkat, di],
  );
  const { data, galat, memuat, muat } = useMuat<HasilTampil | null>(ambil);

  return { teks, setTeks, cariSekarang, kurang, buka, data, galat, mencari: cari !== "" && memuat, usang: data?.kunci !== kunci, muat };
}
