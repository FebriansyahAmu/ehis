"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "ehis.loket.v1";

export type JenisFilter = "Semua" | "Baru" | "Lama";

export interface LoketSession {
  pos: string;
  loket: string;
  tanggal: string; // yyyy-mm-dd
  jenisPasien: JenisFilter;
  petugas: string;
  openedAt: number;
}

export interface PanggilanRef {
  kodebooking: string;
  pos: string;
  loket: string;
  calledAt: number;
  /** Jumlah panggil ulang setelah panggilan pertama (0 = baru sekali dipanggil). */
  recalls: number;
}

interface StoreState {
  session: LoketSession | null;
  panggilan: Record<string, PanggilanRef>;
}

const EMPTY: StoreState = { session: null, panggilan: {} };

const snapshot: StoreState = load();
const listeners = new Set<() => void>();

// ── Persistence ────────────────────────────────────────────

function load(): StoreState {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<StoreState>;
      return {
        session: p.session ?? null,
        panggilan: p.panggilan ?? {},
      };
    }
  } catch {
    /* ignore */
  }
  return EMPTY;
}

// ── Subscription / hook ────────────────────────────────────

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): StoreState {
  return snapshot;
}

function getServerSnapshot(): StoreState {
  return EMPTY;
}

export function useLoketStore(): StoreState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
