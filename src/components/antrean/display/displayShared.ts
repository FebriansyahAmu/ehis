"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { susunKisi, type Kisi, type OpsiKisi } from "@/lib/antrean/display/susunan";

const tanpaLangganan = () => () => {};

export const useDiPeramban = (): boolean =>
  useSyncExternalStore(
    tanpaLangganan,
    () => true,
    () => false,
  );

function tiapDetik(cb: () => void) {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
}

/** Waktu sekarang dibulatkan ke `langkah` ms (render ulang hanya saat nilainya berganti). null di server. */
export function useWaktu(langkah: number): Date | null {
  const ms = useSyncExternalStore(tiapDetik, () => Math.floor(Date.now() / langkah) * langkah, () => 0);
  return ms === 0 ? null : new Date(ms);
}

/** `true` setelah `ms` tanpa gerakan pointer/sentuhan/keyboard; aktivitas apa pun → `false`. */
export function useIdle(ms: number): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t = setTimeout(() => setIdle(true), ms);
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), ms);
    };
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    return () => {
      clearTimeout(t);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [ms]);
  return idle;
}

/** Cegah layar TV/mini-PC padam selama halaman terlihat. Butuh HTTPS; tanpa dukungan → diabaikan. */
export function useLayarMenyala() {
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let kunci: WakeLockSentinel | null = null;
    let selesai = false;
    // Browser melepas kunci tiap kali tab disembunyikan → minta lagi saat terlihat.
    const minta = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const k = await navigator.wakeLock.request("screen");
        if (selesai) void k.release();
        else kunci = k;
      } catch {
        /* ditolak (mis. baterai lemah) */
      }
    };
    void minta();
    document.addEventListener("visibilitychange", minta);
    return () => {
      selesai = true;
      document.removeEventListener("visibilitychange", minta);
      void kunci?.release();
    };
  }, []);
}

/** Ukur wadah → jumlah kolom × baris kotak yang muat (null sebelum terukur). Em = ukuran teks wadah. */
export function useKisi({ kolomMin, barisMin, celah }: OpsiKisi): [(el: HTMLElement | null) => void, Kisi | null] {
  const [kisi, setKisi] = useState<Kisi | null>(null);
  const ref = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return;
      const ro = new ResizeObserver(() => {
        const em = parseFloat(getComputedStyle(el).fontSize);
        const k = susunKisi(el.clientWidth, el.clientHeight, em, { kolomMin, barisMin, celah });
        setKisi((lama) => (lama?.kolom === k.kolom && lama.baris === k.baris ? lama : k));
      });
      ro.observe(el);
      return () => ro.disconnect();
    },
    [kolomMin, barisMin, celah],
  );
  return [ref, kisi];
}
