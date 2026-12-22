"use client";

// ANT7 — Tema Display antrean (terang/gelap) + pilihan tersimpan per perangkat. Yang ditimpa adalah
// token shadcn (`--ui-*`), jadi komponen di dalamnya cukup memakai kelas semantik (bg-card,
// text-muted-foreground, …). Semua netral; satu-satunya warna aksen = hijau laut di panel panggilan.
// Pasangan teks lolos kontras 4.5:1. `color-scheme: only …` agar scrollbar bawaan ikut tema.

import { useCallback, useSyncExternalStore, type CSSProperties } from "react";

export type DisplayTema = "terang" | "gelap";

export const TEMA_TOKENS: Record<DisplayTema, CSSProperties> = {
  terang: {
    colorScheme: "only light",
    "--ui-background": "#f5f7f6",
    "--ui-foreground": "#17211f",
    "--ui-card": "#ffffff",
    "--ui-card-foreground": "#17211f",
    "--ui-muted": "#f3f6f5",
    "--ui-muted-foreground": "#566360",
    "--ui-secondary": "#e8f1ef",
    "--ui-secondary-foreground": "#115e59",
    "--ui-accent": "#edf2f0",
    "--ui-accent-foreground": "#17211f",
    "--ui-border": "#e2e8e6",
    "--ui-primary": "#115e59",
    "--ui-primary-foreground": "#ffffff",
  } as CSSProperties,
  gelap: {
    colorScheme: "only dark",
    "--ui-background": "#0b100f",
    "--ui-foreground": "#edf3f1",
    "--ui-card": "#131a19",
    "--ui-card-foreground": "#edf3f1",
    "--ui-muted": "#1a2321",
    "--ui-muted-foreground": "#a2b0ac",
    "--ui-secondary": "#183330",
    "--ui-secondary-foreground": "#a5e3d8",
    "--ui-accent": "#1f2a28",
    "--ui-accent-foreground": "#edf3f1",
    "--ui-border": "#24302d",
    "--ui-primary": "#115e59",
    "--ui-primary-foreground": "#ffffff",
  } as CSSProperties,
};

const KEY = "ehis.display.tema";
const DEFAULT: DisplayTema = "terang";
const listeners = new Set<() => void>();
/** Cadangan di memori bila localStorage diblokir (mode privat / kebijakan perangkat). */
let memTema: DisplayTema | null = null;

function baca(): DisplayTema {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "terang" || v === "gelap") return v;
  } catch {
    /* localStorage tak tersedia */
  }
  return memTema ?? DEFAULT;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export function useDisplayTema(): [DisplayTema, (t: DisplayTema) => void] {
  const tema = useSyncExternalStore(subscribe, baca, () => DEFAULT);
  const setTema = useCallback((t: DisplayTema) => {
    memTema = t;
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* tetap berlaku di memori untuk sesi ini */
    }
    listeners.forEach((l) => l());
  }, []);
  return [tema, setTema];
}
