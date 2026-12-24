import { useEffect } from "react";

export function useBerkala(jalankan: () => unknown, jedaMs: number): void {
  useEffect(() => {
    let terakhir = Date.now();
    const segarkan = () => {
      if (document.visibilityState !== "visible") return;
      terakhir = Date.now();
      jalankan();
    };
    const saatTerlihat = () => {
      if (Date.now() - terakhir >= jedaMs) segarkan();
    };
    const berkala = window.setInterval(segarkan, jedaMs);
    document.addEventListener("visibilitychange", saatTerlihat);
    return () => {
      window.clearInterval(berkala);
      document.removeEventListener("visibilitychange", saatTerlihat);
    };
  }, [jalankan, jedaMs]);
}
