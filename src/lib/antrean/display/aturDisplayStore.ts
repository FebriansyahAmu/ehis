// Pengaturan layar display, tersimpan per perangkat (localStorage): tiap TV boleh berbeda.

"use client";

import { useSyncExternalStore } from "react";
import { TAHAP_TAMPIL, type TahapTampil } from "./panggilan";

export type BentukMedia = "otomatis" | "landscape" | "potret";
export type IsiVideo = "utuh" | "penuh";
export const JEDA_OPSI = [8, 12, 20] as const;
export type Jeda = (typeof JEDA_OPSI)[number];
export const MAKS_PESAN = 12;

export interface AturanDisplay {
  tahap: TahapTampil;
  suaraPanggilan: boolean;
  bentuk: BentukMedia;
  isi: IsiVideo;
  suaraVideo: boolean;
  jadwal: boolean;
  /** Ikut tampilkan hari praktik berikutnya. */
  berikut: boolean;
  /** Detik per halaman jadwal / info. */
  jeda: Jeda;
  /** Teks berjalan; kosong = pesan bawaan. */
  pesan: string[];
}

export const ATURAN_BAWAAN: AturanDisplay = {
  tahap: "Admisi", suaraPanggilan: true,
  bentuk: "otomatis", isi: "utuh", suaraVideo: false, jadwal: true, berikut: true, jeda: 12, pesan: [],
};

const KEY = "ehis.display.atur.v1";

/** Baca JSON tersimpan; bagian yang hilang atau rusak memakai nilai bawaan. */
export function bacaAturan(mentah: string | null): AturanDisplay {
  let o: Record<string, unknown> = {};
  try {
    const v: unknown = JSON.parse(mentah ?? "{}");
    if (v && typeof v === "object") o = v as Record<string, unknown>;
  } catch {
    /* JSON rusak → bawaan */
  }
  const b = ATURAN_BAWAAN;
  const ya = (k: "suaraPanggilan" | "suaraVideo" | "jadwal" | "berikut") => (typeof o[k] === "boolean" ? (o[k] as boolean) : b[k]);
  return {
    tahap: TAHAP_TAMPIL.find((t) => t === o.tahap) ?? b.tahap,
    suaraPanggilan: ya("suaraPanggilan"),
    bentuk: o.bentuk === "landscape" || o.bentuk === "potret" ? o.bentuk : b.bentuk,
    isi: o.isi === "penuh" ? "penuh" : b.isi,
    suaraVideo: ya("suaraVideo"),
    jadwal: ya("jadwal"),
    berikut: ya("berikut"),
    jeda: JEDA_OPSI.find((j) => j === o.jeda) ?? b.jeda,
    pesan: Array.isArray(o.pesan) ? rapikanPesan(o.pesan.filter((p): p is string => typeof p === "string")) : b.pesan,
  };
}

/** Buang baris kosong dan spasi berlebih. */
export function rapikanPesan(baris: readonly string[]): string[] {
  return baris.map((p) => p.trim().replace(/\s+/g, " ")).filter(Boolean).slice(0, MAKS_PESAN);
}

let state: AturanDisplay | null = null;
const listeners = new Set<() => void>();

function snapshot(): AturanDisplay {
  if (state === null) {
    try {
      state = bacaAturan(localStorage.getItem(KEY));
    } catch {
      state = ATURAN_BAWAAN; // localStorage diblokir
    }
  }
  return state;
}

function dariTabLain(e: StorageEvent) {
  if (e.key !== KEY) return;
  state = bacaAturan(e.newValue);
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", dariTabLain);
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) window.removeEventListener("storage", dariTabLain);
  };
}

export function ubahAturan(patch: Partial<AturanDisplay>) {
  state = { ...snapshot(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* tetap berlaku di memori untuk sesi ini */
  }
  listeners.forEach((l) => l());
}

export function useAturanDisplay(): AturanDisplay {
  return useSyncExternalStore(subscribe, snapshot, () => ATURAN_BAWAAN);
}
