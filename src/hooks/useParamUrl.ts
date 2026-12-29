import { useSearchParams } from "next/navigation";

type PerubahanParam = Readonly<Record<string, string | null>>;

function tulisParamUrl(perubahan: PerubahanParam, cara: "pushState" | "replaceState"): void {
  const url = new URL(window.location.href);
  Object.entries(perubahan).forEach(([nama, nilai]) => {
    if (nilai === null) url.searchParams.delete(nama);
    else url.searchParams.set(nama, nilai);
  });
  if (url.search === window.location.search) return;
  window.history[cara](null, "", `${url.pathname}${url.search}`);
}

export const gantiParamUrl = (perubahan: PerubahanParam): void => tulisParamUrl(perubahan, "replaceState");

export const tambahRiwayatUrl = (perubahan: PerubahanParam): void => tulisParamUrl(perubahan, "pushState");

export function useParamUrl(nama: string): [string | null, (nilai: string | null) => void] {
  return [useSearchParams().get(nama), (nilai) => gantiParamUrl({ [nama]: nilai })];
}

export function useTabUrl<T extends string>(kunci: readonly T[]): [T, (tab: string) => void] {
  const [mentah, ubah] = useParamUrl("tab");
  const tab = kunci.find((k) => k === mentah) ?? kunci[0];
  return [tab, (pilihan) => ubah(pilihan === kunci[0] ? null : pilihan)];
}
