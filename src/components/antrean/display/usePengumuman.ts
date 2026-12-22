"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { KEADAAN_AWAL, makePengumuman } from "@/lib/antrean/display/pengumuman";

const SENTUHAN = ["pointerdown", "pointerup", "keydown"] as const;

export function usePengumuman(aktif: boolean) {
  const [pengumuman] = useState(makePengumuman);
  const keadaan = useSyncExternalStore(pengumuman.langganan, pengumuman.keadaan, () => KEADAAN_AWAL);

  useEffect(() => {
    if (!aktif) return;
    const { nyalakan, matikan } = pengumuman;
    nyalakan();
    SENTUHAN.forEach((s) => window.addEventListener(s, nyalakan, { passive: true }));
    return () => {
      SENTUHAN.forEach((s) => window.removeEventListener(s, nyalakan));
      matikan();
    };
  }, [aktif, pengumuman]);

  return { ...keadaan, umumkan: pengumuman.umumkan };
}
