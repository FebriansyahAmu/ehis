import { useCallback, useEffect, useState } from "react";
import { MAKS_KATA, MIN_KATA } from "@/lib/billing/saringanTagihan";

const TUNDA_CARI = 300;

export function kataDicari(teks: string): string {
  const kata = teks.trim().slice(0, MAKS_KATA);
  return kata.length < MIN_KATA ? "" : kata;
}

export function useKataTagihan(teks: string) {
  const dicari = kataDicari(teks);
  const [q, setQ] = useState(dicari);
  const cariSekarang = useCallback(() => setQ(dicari), [dicari]);

  useEffect(() => {
    const tunda = window.setTimeout(cariSekarang, dicari ? TUNDA_CARI : 0);
    return () => window.clearTimeout(tunda);
  }, [dicari, cariSekarang]);

  return { q, cariSekarang, kurang: teks.trim() !== "" && dicari === "" };
}
