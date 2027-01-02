import { useCallback, useState } from "react";

const melebihi = ({ scrollHeight, clientHeight }: Element): boolean => scrollHeight > clientHeight + 1;

export function useTerpotong(pemilih: string) {
  const [terpotong, setTerpotong] = useState(false);

  const wadahRef = useCallback((wadah: HTMLElement | null) => {
    if (!wadah) return undefined;
    const pengamat = new ResizeObserver(() => setTerpotong([...wadah.querySelectorAll(pemilih)].some(melebihi)));
    pengamat.observe(wadah);
    return () => pengamat.disconnect();
  }, [pemilih]);

  return { terpotong, wadahRef };
}
