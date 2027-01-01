import type { KeyboardEvent } from "react";

const TITIK = 'input[type="text"], [role="radiogroup"], [role="combobox"]';

export const enterKe = (dituju: string) => (e: KeyboardEvent<HTMLElement>): void => {
  if (e.key !== "Enter" || e.nativeEvent.isComposing || !(e.target instanceof HTMLElement)) return;
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
    e.currentTarget.closest("form")?.requestSubmit();
    return;
  }
  const asal = e.target;
  if (asal.getAttribute("role") === "combobox") return;
  const titik = [...e.currentTarget.querySelectorAll<HTMLElement>(dituju)];
  const urutan = titik.findIndex((t) => t.contains(asal));
  if (urutan < 0) return;
  e.preventDefault();
  titik[urutan + 1]?.focus();
};

export const enterLanjut = enterKe(TITIK);
