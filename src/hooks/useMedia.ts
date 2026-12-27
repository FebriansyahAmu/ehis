import { useCallback, useSyncExternalStore } from "react";

export function useMedia(kueri: string): boolean {
  const langganan = useCallback(
    (saatBerubah: () => void) => {
      const media = window.matchMedia(kueri);
      media.addEventListener("change", saatBerubah);
      return () => media.removeEventListener("change", saatBerubah);
    },
    [kueri],
  );
  return useSyncExternalStore(
    langganan,
    () => window.matchMedia(kueri).matches,
    () => false,
  );
}
