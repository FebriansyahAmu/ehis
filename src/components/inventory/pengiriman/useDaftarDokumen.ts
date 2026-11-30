"use client";

// Pemuat daftar dokumen Pengiriman (penerimaan / transfer) dengan cursor: halaman pertama dimuat
// ulang lewat `ulang()` (mengganti daftar), halaman berikutnya lewat `lebih()` (ditambahkan).
// Galat muat ulang mempertahankan data terakhir yang berhasil. `ganti(dto)` memperbarui satu
// dokumen di tempat setelah posting/batal (tanpa memuat ulang semuanya).

import { useCallback, useEffect, useRef, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";

export interface HalamanDokumen<T> {
  items: T[];
  cursor: string | null;
}
type Pemuat<T> = (q: { limit: number; cursor?: string }, signal?: AbortSignal) => Promise<HalamanDokumen<T>>;

interface Keadaan<T> {
  kunci: number;
  waktu: number;
  items: T[] | null;
  cursor: string | null;
  galat: string | null;
}

const PER_HALAMAN = 50;

export function useDaftarDokumen<T extends { id: string }>(pemuat: Pemuat<T>) {
  const [muat, setMuat] = useState(0);
  const [k, setK] = useState<Keadaan<T> | null>(null);
  const [lagi, setLagi] = useState<{ sibuk: boolean; galat: string | null }>({ sibuk: false, galat: null });
  const pemuatRef = useRef(pemuat);
  const waktuRef = useRef(0);

  useEffect(() => {
    const ac = new AbortController();
    pemuatRef.current({ limit: PER_HALAMAN }, ac.signal)
      .then(({ items, cursor }) => {
        if (ac.signal.aborted) return;
        const waktu = Date.now();
        waktuRef.current = waktu;
        setK({ kunci: muat, waktu, items, cursor, galat: null });
        setLagi({ sibuk: false, galat: null });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        setK((p) => ({ kunci: muat, waktu: p?.waktu ?? 0, items: p?.items ?? null, cursor: p?.cursor ?? null, galat: pesanGalat(e) }));
      });
    return () => ac.abort();
  }, [muat]);

  const memuat = k?.kunci !== muat;
  const ulang = useCallback(() => setMuat((n) => n + 1), []);

  const lebih = useCallback(async () => {
    const cursor = k?.cursor;
    if (!cursor || lagi.sibuk) return;
    setLagi({ sibuk: true, galat: null });
    try {
      const hal = await pemuatRef.current({ limit: PER_HALAMAN, cursor });
      setK((p) => {
        if (!p || p.cursor !== cursor) return p; // daftar sudah dimuat ulang sementara itu
        const ada = new Set((p.items ?? []).map((d) => d.id));
        return { ...p, items: [...(p.items ?? []), ...hal.items.filter((d) => !ada.has(d.id))], cursor: hal.cursor };
      });
      setLagi({ sibuk: false, galat: null });
    } catch (e) {
      setLagi({ sibuk: false, galat: pesanGalat(e) });
    }
  }, [k?.cursor, lagi.sibuk]);

  const ganti = useCallback((dto: T) => {
    setK((p) => (p && p.items ? { ...p, items: p.items.map((d) => (d.id === dto.id ? dto : d)) } : p));
  }, []);

  return {
    items: k?.items ?? null,
    galat: k?.galat ?? null,
    waktu: k?.waktu ?? 0,
    adaLagi: !!k?.cursor,
    memuat,
    memuatLagi: lagi.sibuk,
    galatLagi: lagi.galat,
    /** Waktu muat terakhir yang berhasil (ref, untuk muat ulang otomatis). */
    waktuRef,
    ulang,
    lebih,
    ganti,
  };
}
