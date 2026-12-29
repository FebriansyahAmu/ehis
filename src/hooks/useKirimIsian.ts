import { useCallback, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { galatMedan } from "@/lib/api/galatMedan";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { fokusMedan } from "@/lib/ui/fokusMedan";

export function useKirimIsian(id: string, pesanUntuk: (e: unknown) => string = pesanGalat) {
  const [galat, setGalat] = useState<GalatIsian>({});
  const [pesan, setPesan] = useState<string | null>(null);
  const [memproses, setMemproses] = useState(false);

  const lupakanGalat = useCallback((patch?: object) => {
    setGalat((lama) => (patch ? Object.fromEntries(Object.entries(lama).filter(([medan]) => !(medan in patch))) : {}));
    setPesan(null);
  }, []);

  function tunjukkan(salah: GalatIsian): void {
    setGalat(salah);
    fokusMedan(id, salah);
  }

  async function kirim(salah: GalatIsian, simpan: () => Promise<void>, onGagal?: (e: unknown) => void): Promise<void> {
    if (memproses) return;
    setPesan(null);
    tunjukkan(salah);
    if (Object.keys(salah).length > 0) return;
    setMemproses(true);
    try {
      await simpan();
    } catch (e) {
      setPesan(pesanUntuk(e));
      tunjukkan(galatMedan(e));
      onGagal?.(e);
    } finally {
      setMemproses(false);
    }
  }

  return { galat, pesan, memproses, lupakanGalat, kirim };
}
