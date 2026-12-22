"use client";

import { useEffect, useState } from "react";

/** Jam sekarang (epoch ms), diperbarui tiap menit — untuk waktu layanan yang masih berjalan. */
export function useKini(): number {
  const [kini, setKini] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setKini(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return kini;
}
