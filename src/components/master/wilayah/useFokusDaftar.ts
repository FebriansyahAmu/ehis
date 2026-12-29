import { useEffect, useRef } from "react";

const fokusHilang = () => document.activeElement === document.body || !document.activeElement?.checkVisibility();

export function useFokusDaftar(tampilan: string) {
  const daftar = useRef<HTMLElement>(null);
  const sebelumnya = useRef(tampilan);

  useEffect(() => {
    if (sebelumnya.current === tampilan) return;
    sebelumnya.current = tampilan;
    const bagian = daftar.current;
    if (!bagian || !fokusHilang()) return;
    bagian.focus({ preventScroll: true });
    if (bagian.getBoundingClientRect().top < 0) bagian.scrollIntoView({ block: "start" });
  }, [tampilan]);

  return daftar;
}
