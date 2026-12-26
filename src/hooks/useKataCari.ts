import { useCallback, useEffect, useState } from "react";

const TUNDA_CARI = 300;

export interface BatasKata {
  min: number;
  maks: number;
}

export function kataDicari(teks: string, { min, maks }: BatasKata): string {
  const kata = teks.trim().slice(0, maks);
  return kata.length < min ? "" : kata;
}

export function useKataCari(teks: string, batas: BatasKata) {
  const dicari = kataDicari(teks, batas);
  const [q, setQ] = useState(dicari);
  const cariSekarang = useCallback(() => setQ(dicari), [dicari]);

  useEffect(() => {
    const tunda = window.setTimeout(cariSekarang, dicari ? TUNDA_CARI : 0);
    return () => window.clearTimeout(tunda);
  }, [dicari, cariSekarang]);

  return { q, cariSekarang, kurang: teks.trim() !== "" && dicari === "" };
}
