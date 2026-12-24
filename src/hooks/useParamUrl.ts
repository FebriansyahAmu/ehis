import { usePathname, useSearchParams } from "next/navigation";

export function useParamUrl(nama: string): [string | null, (nilai: string | null) => void] {
  const params = useSearchParams();
  const pathname = usePathname();

  function ubah(nilai: string | null) {
    const p = new URLSearchParams(params);
    if (nilai === null) p.delete(nama);
    else p.set(nama, nilai);
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }

  return [params.get(nama), ubah];
}

export function useTabUrl<T extends string>(kunci: readonly T[]): [T, (tab: string) => void] {
  const [mentah, ubah] = useParamUrl("tab");
  const tab = kunci.find((k) => k === mentah) ?? kunci[0];
  return [tab, (pilihan) => ubah(pilihan === kunci[0] ? null : pilihan)];
}
