// Pengaturan anjungan, tersimpan per perangkat (localStorage): tiap mesin bisa punya printer berbeda.

"use client";

import { useSyncExternalStore } from "react";

export const LEBAR_KERTAS = [58, 80] as const;
export type LebarKertas = (typeof LEBAR_KERTAS)[number];

export const KAMERA = ["mati", "depan", "belakang"] as const;
export type PilihanKamera = (typeof KAMERA)[number];
export type ArahKamera = Exclude<PilihanKamera, "mati">;

export interface AturanApm {
  /** Langsung cetak struk begitu nomor terbit. */
  cetakOtomatis: boolean;
  /** Lebar kertas printer termal (mm). */
  lebar: LebarKertas;
  kamera: PilihanKamera;
}

export const ATURAN_APM_BAWAAN: AturanApm = { cetakOtomatis: true, lebar: 80, kamera: "depan" };

const KEY = "ehis.apm.atur.v2";
/** Di v1 cetak otomatis bawaannya mati, jadi nilai tersimpannya belum tentu pilihan petugas: hanya lebar kertas yang dibawa. */
const KEY_LAMA = "ehis.apm.atur.v1";

/** Baca JSON tersimpan; bagian yang hilang atau rusak memakai nilai bawaan. */
export function bacaAturanApm(mentah: string | null): AturanApm {
  try {
    const v: unknown = JSON.parse(mentah ?? "null");
    if (v === null || typeof v !== "object") return ATURAN_APM_BAWAAN;
    const o = v as Record<string, unknown>;
    return {
      cetakOtomatis: o.cetakOtomatis !== false,
      lebar: LEBAR_KERTAS.find((l) => l === o.lebar) ?? ATURAN_APM_BAWAAN.lebar,
      kamera: KAMERA.find((k) => k === o.kamera) ?? ATURAN_APM_BAWAAN.kamera,
    };
  } catch {
    return ATURAN_APM_BAWAAN;
  }
}

let state: AturanApm | null = null;
const listeners = new Set<() => void>();

function snapshot(): AturanApm {
  if (state === null) {
    try {
      const simpanan = localStorage.getItem(KEY);
      state = simpanan !== null
        ? bacaAturanApm(simpanan)
        : { ...ATURAN_APM_BAWAAN, lebar: bacaAturanApm(localStorage.getItem(KEY_LAMA)).lebar };
    } catch {
      state = ATURAN_APM_BAWAAN; // localStorage diblokir
    }
  }
  return state;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function ubahAturanApm(patch: Partial<AturanApm>) {
  state = { ...snapshot(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* tetap berlaku di memori untuk sesi ini */
  }
  listeners.forEach((l) => l());
}

export function useAturanApm(): AturanApm {
  return useSyncExternalStore(subscribe, snapshot, () => ATURAN_APM_BAWAAN);
}
