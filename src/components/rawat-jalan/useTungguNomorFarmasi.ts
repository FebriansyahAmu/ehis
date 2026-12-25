import { useEffect } from "react";
import { getKunjungan, type KunjunganDTO } from "@/lib/api/kunjungan";

const JEDA_MS = 30_000;

export function useTungguNomorFarmasi(kunjungan: KunjunganDTO | undefined, onBerubah: () => unknown) {
  const ditunggu = kunjungan?.antreanFarmasi?.nomor === null ? kunjungan.id : null;

  useEffect(() => {
    if (ditunggu === null) return;
    const kontrol = new AbortController();
    const periksa = () => {
      if (document.visibilityState !== "visible") return;
      getKunjungan(ditunggu, kontrol.signal)
        .then(({ antreanFarmasi }) => {
          if (!kontrol.signal.aborted && antreanFarmasi?.nomor !== null) onBerubah();
        })
        .catch(() => undefined);
    };
    const jeda = window.setInterval(periksa, JEDA_MS);
    document.addEventListener("visibilitychange", periksa);
    return () => {
      kontrol.abort();
      window.clearInterval(jeda);
      document.removeEventListener("visibilitychange", periksa);
    };
  }, [ditunggu, onBerubah]);
}
