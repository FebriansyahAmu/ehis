import type { GalatIsian } from "@/lib/schemas/galatIsian";

const BISA_DIISI = "input, button, textarea";

export const kunciMedan = (awalan: string, medan: string): string => `${awalan}-${medan}`;

export function fokusMedan(awalan: string, galat: GalatIsian): void {
  const kunci = new Set(Object.keys(galat).map((medan) => kunciMedan(awalan, medan)));
  const bagian = [...document.querySelectorAll<HTMLElement>("[data-medan]")].find((b) => kunci.has(b.dataset.medan ?? ""));
  bagian?.querySelector<HTMLElement>(BISA_DIISI)?.focus();
}
