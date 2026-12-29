import type { KeyboardEvent } from "react";
import { pilihTetangga, type Arah } from "@/lib/ui/tetangga";

const ARAH: Record<string, Arah> = { ArrowLeft: "kiri", ArrowRight: "kanan", ArrowUp: "atas", ArrowDown: "bawah" };
const BUTIR = "[role='option']";
const DAFTAR = "[data-daftar]";

const butirTampak = (wadah: Element) => [...wadah.querySelectorAll<HTMLElement>(BUTIR)].filter((butir) => butir.checkVisibility());

function butirTujuan(e: KeyboardEvent<HTMLElement>, asal: HTMLElement): HTMLElement | undefined {
  if (!asal.matches(BUTIR)) {
    if (e.key !== "ArrowDown" || !asal.matches(`input, ${DAFTAR}`)) return undefined;
    const tampak = butirTampak(asal.closest(DAFTAR) ?? e.currentTarget);
    return tampak.find((butir) => butir.tabIndex === 0) ?? tampak[0];
  }
  if (e.key === "Home" || e.key === "End") return butirTampak(asal.closest("[role='listbox']") ?? e.currentTarget).at(e.key === "Home" ? 0 : -1);
  if (!(e.key in ARAH)) return undefined;
  const calon = butirTampak(e.currentTarget).filter((butir) => butir !== asal);
  return calon[pilihTetangga(asal.getBoundingClientRect(), calon.map((butir) => butir.getBoundingClientRect()), ARAH[e.key])];
}

export function navigasiPanah(e: KeyboardEvent<HTMLElement>): void {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !(e.target instanceof HTMLElement)) return;
  const tujuan = butirTujuan(e, e.target);
  if (!tujuan) return;
  e.preventDefault();
  tujuan.focus({ preventScroll: true });
  tujuan.scrollIntoView({ block: "nearest", inline: "nearest" });
}
