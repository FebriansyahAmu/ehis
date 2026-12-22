"use client";

import { useEffect, useState } from "react";
import { getJadwalDisplay } from "@/lib/api/antrean/display";
import type { JadwalDisplayDTO } from "@/lib/schemas/antrean/display";

const SEGARKAN_MS = 10 * 60_000;
const ULANGI_MS = 30_000;

export function useJadwalDisplay(): JadwalDisplayDTO[] | null {
  const [jadwal, setJadwal] = useState<JadwalDisplayDTO[] | null>(null);

  useEffect(() => {
    const kendali = new AbortController();
    let berikutnya: ReturnType<typeof setTimeout> | undefined;
    async function muat() {
      let jeda = SEGARKAN_MS;
      try {
        const baru = await getJadwalDisplay(kendali.signal);
        if (!kendali.signal.aborted) setJadwal(baru);
      } catch {
        jeda = ULANGI_MS;
      }
      if (!kendali.signal.aborted) berikutnya = setTimeout(() => void muat(), jeda);
    }
    void muat();
    return () => {
      kendali.abort();
      clearTimeout(berikutnya);
    };
  }, []);

  return jadwal;
}
