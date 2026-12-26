import { useEffect, useState } from "react";

const DETAK_MS = 30_000;

export function useSaat(): number {
  const [saat, setSaat] = useState(() => Date.now());
  useEffect(() => {
    const detak = window.setInterval(() => setSaat(Date.now()), DETAK_MS);
    return () => window.clearInterval(detak);
  }, []);
  return saat;
}
