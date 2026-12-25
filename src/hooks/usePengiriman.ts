import { useEffect, useEffectEvent, useSyncExternalStore } from "react";
import { pantauPengiriman, statusPengiriman, terimaKiriman, type StatusPengiriman } from "@/lib/draf/pengiriman";

export function usePengiriman<T>(kunci: string, saatTerkirim: (terkirim: T) => void): StatusPengiriman {
  const terima = useEffectEvent(saatTerkirim);
  useEffect(() => terimaKiriman(kunci, (terkirim) => terima(terkirim as T)), [kunci]);

  return useSyncExternalStore(pantauPengiriman, () => statusPengiriman(kunci), () => "siap");
}
