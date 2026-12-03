"use client";

// Draf koding satu sistem (iDRG / INA-CBG) di ruang kerja — dipegang orkestrator supaya tidak hilang saat
// berpindah tab. State turunan, tanpa efek:
// • `dasar` = tanda koding tersimpan saat koder mulai mengubah. Koder belum mengubah apa pun → draf
//   mengikuti server (muat ulang / hasil aksi lain langsung tampil). Sudah mengubah → draf dipertahankan.
// • "Belum disimpan" = draf berbeda dari koding tersimpan.
// • Sesudah simpan, `selaras(k)` menjadikan koding tersimpan sebagai dasar baru; baris lokal dipertahankan
//   bila isinya sama (kunci React, fokus, dan sorotan tidak hilang).
// `usePintasanSimpan` = Ctrl/⌘+S untuk tab yang sedang aktif (pendengar dipasang sekali, referensi terbaru
// lewat ref) — tab lain tidak menelan pintasan.

import { useEffect, useMemo, useRef, useState } from "react";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { draftDari, tandaDraft, type DraftKoding, type SistemKoding } from "./kodingDraft";

export interface DraftKodingState {
  draft: DraftKoding;
  dirty: boolean;
  ubah: (next: DraftKoding) => void;
  batalkan: () => void;
  /** Panggil dengan klaim hasil simpan. */
  selaras: (k: KlaimDetailDTO) => void;
}

export function useDraftKoding(klaim: KlaimDetailDTO | null, sistem: SistemKoding): DraftKodingState | null {
  const [draf, setDraf] = useState<{ dasar: string; d: DraftKoding } | null>(null);
  const server = useMemo(() => (klaim ? draftDari(klaim, sistem) : null), [klaim, sistem]);
  if (!server) return null;

  const tandaServer = tandaDraft(server);
  const tandaLokal = draf ? tandaDraft(draf.d) : tandaServer;
  const diubah = draf !== null && tandaLokal !== draf.dasar;
  const dirty = diubah && tandaLokal !== tandaServer;
  const draft = draf && (diubah || tandaLokal === tandaServer) ? draf.d : server;

  return {
    draft,
    dirty,
    ubah: (next) => setDraf({ dasar: dirty && draf ? draf.dasar : tandaServer, d: next }),
    batalkan: () => setDraf(null),
    selaras: (k) => {
      const t = tandaDraft(draftDari(k, sistem));
      setDraf((p) => (p && tandaDraft(p.d) === t ? { dasar: t, d: p.d } : null));
    },
  };
}

export function usePintasanSimpan(aktif: boolean, simpan: () => void) {
  const ref = useRef({ aktif, simpan });
  useEffect(() => {
    ref.current = { aktif, simpan };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!ref.current.aktif || !(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      ref.current.simpan();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
