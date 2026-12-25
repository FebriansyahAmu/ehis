import { useEffect, useRef, useState, type RefObject } from "react";
import { fokusIsian } from "./daftarShared";

const LAMA_TRANSISI_MS = 420;
const MAKS_FRAME_FOKUS = 40;

export type TujuanFokus = string | RefObject<HTMLElement | null>;

function fokuskan(tujuan: TujuanFokus): boolean {
  if (typeof tujuan !== "string") {
    tujuan.current?.focus();
    return tujuan.current !== null;
  }
  if (!document.getElementById(tujuan)) return false;
  fokusIsian(tujuan);
  return true;
}

export function useLangkah<L extends string>(langkah: readonly L[], mulai: L) {
  const [idx, setIdx] = useState(() => Math.max(langkah.indexOf(mulai), 0));
  const [arah, setArah] = useState<1 | -1>(1);
  const [fokusKe, setFokusKe] = useState<{ tujuan: TujuanFokus } | null>(null);
  const judulRef = useRef<HTMLHeadingElement>(null);
  const beralihSampai = useRef(0);
  const posisi = Math.min(idx, langkah.length - 1);

  useEffect(() => {
    if (!fokusKe) return;
    let sisa = MAKS_FRAME_FOKUS;
    let frame = requestAnimationFrame(function coba() {
      if (!fokuskan(fokusKe.tujuan) && --sisa > 0) frame = requestAnimationFrame(coba);
    });
    return () => cancelAnimationFrame(frame);
  }, [fokusKe]);

  const fokus = (tujuan: TujuanFokus) => setFokusKe({ tujuan });

  function pindah(ke: number, tujuan: TujuanFokus = judulRef) {
    setArah(ke >= posisi ? 1 : -1);
    setIdx(ke);
    beralihSampai.current = performance.now() + LAMA_TRANSISI_MS;
    fokus(tujuan);
  }

  return {
    posisi,
    arah,
    kini: langkah[posisi],
    judulRef,
    fokus,
    pindah,
    beralih: () => performance.now() < beralihSampai.current,
    keLangkah: (l: L, tujuan?: TujuanFokus) => {
      const ke = langkah.indexOf(l);
      if (ke >= 0) pindah(ke, tujuan);
    },
  };
}
