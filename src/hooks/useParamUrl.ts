import { useSearchParams } from "next/navigation";

export function gantiParamUrl(perubahan: Readonly<Record<string, string | null>>): void {
  const url = new URL(window.location.href);
  Object.entries(perubahan).forEach(([nama, nilai]) => {
    if (nilai === null) url.searchParams.delete(nama);
    else url.searchParams.set(nama, nilai);
  });
  if (url.search === window.location.search) return;
  window.history.replaceState(null, "", `${url.pathname}${url.search}`);
}

export function useParamUrl(nama: string): [string | null, (nilai: string | null) => void] {
  return [useSearchParams().get(nama), (nilai) => gantiParamUrl({ [nama]: nilai })];
}

export function useTabUrl<T extends string>(kunci: readonly T[]): [T, (tab: string) => void] {
  const [mentah, ubah] = useParamUrl("tab");
  const tab = kunci.find((k) => k === mentah) ?? kunci[0];
  return [tab, (pilihan) => ubah(pilihan === kunci[0] ? null : pilihan)];
}
