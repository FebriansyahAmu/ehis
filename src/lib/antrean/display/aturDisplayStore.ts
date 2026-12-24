"use client";

import { useSyncExternalStore } from "react";
import { TAHAP_TAMPIL, type TahapTampil } from "./panggilan";

export type BentukMedia = "otomatis" | "landscape" | "potret";
export type IsiVideo = "utuh" | "penuh";
export const JEDA_OPSI = [8, 12, 20] as const;
export type Jeda = (typeof JEDA_OPSI)[number];
export const MAKS_PESAN = 12;
const POLA_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export interface AturanDisplay {
  tahap: TahapTampil;
  poli: string[];
  pos: string[];
  suaraPanggilan: boolean;
  bentuk: BentukMedia;
  isi: IsiVideo;
  suaraVideo: boolean;
  jadwal: boolean;
  berikut: boolean;
  jeda: Jeda;
  pesan: string[];
}

export const ATURAN_BAWAAN: AturanDisplay = {
  tahap: "Admisi",
  poli: [],
  pos: [],
  suaraPanggilan: true,
  bentuk: "otomatis",
  isi: "utuh",
  suaraVideo: false,
  jadwal: true,
  berikut: true,
  jeda: 12,
  pesan: [],
};

export function rapikanPesan(baris: readonly string[]): string[] {
  return baris.map((p) => p.trim().replace(/\s+/g, " ")).filter(Boolean).slice(0, MAKS_PESAN);
}

function uraikan(mentah: string | null): Record<string, unknown> {
  try {
    const isi: unknown = JSON.parse(mentah ?? "{}");
    return isi && typeof isi === "object" ? (isi as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const daftarTeks = (nilai: unknown): string[] =>
  Array.isArray(nilai) ? nilai.filter((v): v is string => typeof v === "string") : [];

const daftarId = (nilai: unknown): string[] => daftarTeks(nilai).filter((id) => POLA_ID.test(id));

export function bacaAturan(mentah: string | null): AturanDisplay {
  const o = uraikan(mentah);
  const b = ATURAN_BAWAAN;
  const ya = (k: "suaraPanggilan" | "suaraVideo" | "jadwal" | "berikut"): boolean => {
    const nilai = o[k];
    return typeof nilai === "boolean" ? nilai : b[k];
  };
  return {
    tahap: TAHAP_TAMPIL.find((t) => t === o.tahap) ?? b.tahap,
    poli: daftarId(o.poli),
    pos: daftarId(o.pos),
    suaraPanggilan: ya("suaraPanggilan"),
    bentuk: o.bentuk === "landscape" || o.bentuk === "potret" ? o.bentuk : b.bentuk,
    isi: o.isi === "penuh" ? "penuh" : b.isi,
    suaraVideo: ya("suaraVideo"),
    jadwal: ya("jadwal"),
    berikut: ya("berikut"),
    jeda: JEDA_OPSI.find((j) => j === o.jeda) ?? b.jeda,
    pesan: rapikanPesan(daftarTeks(o.pesan)),
  };
}

function makeAturanStore(kunci: string) {
  const pendengar = new Set<() => void>();
  let aturan: AturanDisplay | null = null;

  const beritahu = () => pendengar.forEach((p) => p());

  function baca(): AturanDisplay {
    if (aturan) return aturan;
    try {
      aturan = bacaAturan(localStorage.getItem(kunci));
    } catch {
      aturan = ATURAN_BAWAAN;
    }
    return aturan;
  }

  function dariTabLain(e: StorageEvent) {
    if (e.key !== kunci) return;
    aturan = bacaAturan(e.newValue);
    beritahu();
  }

  return {
    baca,
    ubah(patch: Partial<AturanDisplay>) {
      const baru = { ...baca(), ...patch };
      aturan = baru;
      try {
        localStorage.setItem(kunci, JSON.stringify(baru));
      } catch (e) {
        console.warn("[display] aturan layar tidak tersimpan di perangkat ini:", e);
      }
      beritahu();
    },
    langganan(cb: () => void) {
      if (pendengar.size === 0) window.addEventListener("storage", dariTabLain);
      pendengar.add(cb);
      return () => {
        pendengar.delete(cb);
        if (pendengar.size === 0) window.removeEventListener("storage", dariTabLain);
      };
    },
  };
}

export type AturanStore = ReturnType<typeof makeAturanStore>;
export type UbahAturan = AturanStore["ubah"];

export const aturanUmum = makeAturanStore("ehis.display.atur.v1");
export const aturanPoli = makeAturanStore("ehis.display.poli.v1");
export const aturanFarmasi = makeAturanStore("ehis.display.farmasi.v1");

export function useAturanDisplay(store: AturanStore): AturanDisplay {
  return useSyncExternalStore(store.langganan, store.baca, () => ATURAN_BAWAAN);
}
