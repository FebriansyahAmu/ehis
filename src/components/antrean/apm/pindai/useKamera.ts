import { useEffect, useState } from "react";

export type KeadaanKamera = "memeriksa" | "ada" | "tidakAda" | "terkunci";

async function periksaKamera(): Promise<KeadaanKamera> {
  if (!navigator.mediaDevices?.getUserMedia) return "terkunci";
  const perangkat = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  return perangkat.some((p) => p.kind === "videoinput") ? "ada" : "tidakAda";
}

export function useKamera(): KeadaanKamera {
  const [keadaan, setKeadaan] = useState<KeadaanKamera>("memeriksa");

  useEffect(() => {
    let lepas = false;
    const perbarui = async () => {
      const kini = await periksaKamera();
      if (!lepas) setKeadaan(kini);
    };
    void perbarui();
    navigator.mediaDevices?.addEventListener("devicechange", perbarui);
    return () => {
      lepas = true;
      navigator.mediaDevices?.removeEventListener("devicechange", perbarui);
    };
  }, []);

  return keadaan;
}
