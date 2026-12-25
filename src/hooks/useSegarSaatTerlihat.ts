import { useEffect, type RefObject } from "react";

const BASI_MS = 60_000;

export function useSegarSaatTerlihat(terkini: RefObject<{ waktu: number } | null>, segarkan: () => void): void {
  useEffect(() => {
    const saatTerlihat = () => {
      const pada = terkini.current?.waktu;
      if (document.visibilityState === "visible" && pada && Date.now() - pada > BASI_MS) segarkan();
    };
    document.addEventListener("visibilitychange", saatTerlihat);
    return () => document.removeEventListener("visibilitychange", saatTerlihat);
  }, [terkini, segarkan]);
}
