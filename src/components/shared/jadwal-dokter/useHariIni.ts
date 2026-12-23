import { useSyncExternalStore } from "react";
import { hariLokal } from "@/lib/antrean/aturan/hari";

export const HARI_BELUM_DIKETAHUI = 0;

function langgan(berubah: () => void) {
  document.addEventListener("visibilitychange", berubah);
  return () => document.removeEventListener("visibilitychange", berubah);
}

export const useHariIni = (): number =>
  useSyncExternalStore(
    langgan,
    () => hariLokal(new Date()),
    () => HARI_BELUM_DIKETAHUI,
  );
