"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";

interface OpsiDiam {
  aktif: boolean;
  /** Lama tanpa sentuhan sebelum pasien ditanya (ms). */
  batas: number;
  /** Lama hitung mundur sesudah ditanya (detik). */
  hitung: number;
  onHabis: () => void;
}

/**
 * Anjungan yang ditinggalkan kembali ke awal agar data pasien tidak terbaca orang berikutnya.
 * `sisa` = detik tersisa saat peringatan tampil, null saat pasien masih aktif.
 */
export function useDiam({ aktif, batas, hitung, onHabis }: OpsiDiam) {
  const terakhir = useRef(0);
  const [sisa, setSisa] = useState<number | null>(null);
  const habis = useEffectEvent(onHabis);

  useEffect(() => {
    if (!aktif) return;
    terakhir.current = Date.now();
    // Begitu peringatan tampil, hanya "Lanjutkan" yang mengulang hitungan.
    const catat = () => {
      const kini = Date.now();
      if (kini - terakhir.current < batas) terakhir.current = kini;
    };
    const kejadian = ["pointerdown", "keydown", "input", "wheel", "touchmove"] as const;
    kejadian.forEach((k) => window.addEventListener(k, catat, { passive: true, capture: true }));
    const id = setInterval(() => {
      const lewat = Date.now() - terakhir.current - batas;
      if (lewat < 0) return;
      const s = Math.ceil(hitung - lewat / 1000);
      setSisa(s > 0 ? s : null);
      if (s <= 0) habis();
    }, 500);
    return () => {
      clearInterval(id);
      kejadian.forEach((k) => window.removeEventListener(k, catat, { capture: true }));
    };
  }, [aktif, batas, hitung]);

  const lanjut = useCallback(() => {
    terakhir.current = Date.now();
    setSisa(null);
  }, []);

  return { sisa: aktif ? sisa : null, lanjut };
}
