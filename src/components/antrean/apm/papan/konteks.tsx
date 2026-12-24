"use client";

// Penghubung papan ketik di layar dengan isian yang sedang dipakai. Ketikan masuk ke posisi kursor
// lewat event `input` asli, jadi isian React, keyboard fisik, dan pemindai barcode berjalan sama.

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

export type Tata = "angka" | "kode" | "nama";

interface Papan {
  tata: Tata;
  fokus: (el: HTMLInputElement, tata: Tata) => void;
  tekan: (teks: string) => void;
  hapus: () => void;
  kosongkan: () => void;
}

const Konteks = createContext<Papan | null>(null);

export function PapanKetikProvider({ children }: { children: ReactNode }) {
  const aktif = useRef<HTMLInputElement | null>(null);
  const [tata, setTata] = useState<Tata>("angka");

  const fokus = useCallback((el: HTMLInputElement, t: Tata) => {
    aktif.current = el;
    setTata(t);
  }, []);

  const ganti = useCallback((teks: string, dari?: number) => {
    const el = aktif.current;
    if (!el?.isConnected) return;
    if (document.activeElement !== el) el.focus();
    const akhir = el.selectionEnd ?? el.value.length;
    const awal = el.selectionStart ?? akhir;
    el.setRangeText(teks, dari ?? awal, akhir, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, []);

  const hapus = useCallback(() => {
    const el = aktif.current;
    if (!el) return;
    const awal = el.selectionStart ?? el.value.length;
    ganti("", awal === el.selectionEnd ? Math.max(0, awal - 1) : awal);
  }, [ganti]);

  const kosongkan = useCallback(() => {
    aktif.current?.select();
    ganti("");
  }, [ganti]);

  const nilai = useMemo(() => ({ tata, fokus, tekan: ganti, hapus, kosongkan }), [tata, fokus, ganti, hapus, kosongkan]);
  return <Konteks.Provider value={nilai}>{children}</Konteks.Provider>;
}

export function usePapan(): Papan {
  const p = useContext(Konteks);
  if (!p) throw new Error("usePapan harus di dalam PapanKetikProvider");
  return p;
}
