import { useEffect } from "react";
import { getKunjungan, type KunjunganDTO } from "@/lib/api/kunjungan";

const JEDA_MS = 30_000;

export type AntreanFarmasiKunjungan = KunjunganDTO["antreanFarmasi"];

export function useTungguNomorFarmasi(
  kunjungan: KunjunganDTO | undefined,
  onBerubah: (antrean: AntreanFarmasiKunjungan) => void,
) {
  const ditunggu = kunjungan?.antreanFarmasi?.nomor === null ? kunjungan.id : null;

  useEffect(() => {
    if (ditunggu === null) return;
    const kontrol = new AbortController();
    const periksa = () => {
      if (document.visibilityState !== "visible") return;
      getKunjungan(ditunggu, kontrol.signal)
        .then(({ antreanFarmasi }) => {
          if (!kontrol.signal.aborted && antreanFarmasi?.nomor !== null) onBerubah(antreanFarmasi);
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
