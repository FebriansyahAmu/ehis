"use client";

// Padanan kode IM untuk saran rekam medis (C-D07) di sumber server. Detail klaim mengirim `padananIm: null`
// karena memuat detail tidak boleh bergantung pada E-Klaim yang sedang bisa dihubungi. Padanan dicari di sini
// lewat C-A19 (hasil dicache 24 jam di server): kode WHO dicari di referensi iDRG, dan hanya kecocokan PERSIS
// yang dipakai. Tanpa kecocokan persis (mis. S72.0 → S72.00/S72.01) hasilnya null, jadi koder memilih sendiri
// lewat "Cari kode IM".
// • Paling banyak 3 permintaan bersamaan. Daftar berubah atau unmount → permintaan dibatalkan; yang sudah
//   selesai tidak dicari ulang.
// • Gagal (jaringan / E-Klaim) → status "galat" per kode + `ulang()` untuk mencoba yang gagal saja.
// • Selama memuat TIDAK ada pengumuman pembaca layar (teks tampak saja). Hanya kegagalan diumumkan, sekali
//   per batch, lewat `onGalat`.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cariReferensiKode } from "@/lib/api/eklaim/klaim";
import type { KlinisKlaimDTO, PadananImDTO } from "@/lib/schemas/eklaim/klaim";
import type { JenisKode } from "./kodingDraft";

export type StatusPadanan = "memuat" | "galat";
type Hasil = PadananImDTO | null | "galat";

const PARALEL = 3;

export const kunciPadanan = (jenis: JenisKode, kode: string) => `${jenis}|${kode.trim().toUpperCase()}`;

/** Kunci kode klinis yang padanannya belum diketahui (unik, urutan rekam medis). */
function kunciCalon(klinis: KlinisKlaimDTO): string[] {
  const k = [
    ...klinis.diagnosa.filter((d) => d.padananIm === null).map((d) => kunciPadanan("dx", d.kode)),
    ...klinis.prosedur.filter((p) => p.padananIm === null).map((p) => kunciPadanan("px", p.kode)),
  ];
  return [...new Set(k)];
}

export interface PadananImState {
  /** Klinis dengan padanan hasil pencarian diisikan. */
  klinis: KlinisKlaimDTO;
  /** Status per `kunciPadanan` — hanya kode yang sedang dicari atau gagal. */
  status: ReadonlyMap<string, StatusPadanan>;
  /** Coba lagi kode yang gagal. */
  ulang: () => void;
}

export function usePadananIm(klinis: KlinisKlaimDTO, aktif: boolean, onGalat?: (jumlah: number) => void): PadananImState {
  const [hasil, setHasil] = useState<ReadonlyMap<string, Hasil>>(() => new Map());
  const [putaran, setPutaran] = useState(0);
  // Hasil yang sudah selesai (dibaca di efek supaya tidak dicari ulang saat efek berjalan lagi).
  const selesai = useRef(new Map<string, Hasil>());
  const onGalatRef = useRef(onGalat);
  useEffect(() => {
    onGalatRef.current = onGalat;
  });

  const calon = useMemo(() => kunciCalon(klinis), [klinis]);
  const kunciEfek = aktif ? calon.join(",") : "";

  useEffect(() => {
    if (!kunciEfek) return;
    const tugas = kunciEfek.split(",").filter((k) => !selesai.current.has(k));
    if (tugas.length === 0) return;
    const ac = new AbortController();
    let berikut = 0;
    let sisa = tugas.length;
    let galat = 0;

    const catat = (k: string, h: Hasil) => {
      selesai.current.set(k, h);
      setHasil((p) => new Map(p).set(k, h));
      if (h === "galat") galat += 1;
      sisa -= 1;
      if (sisa === 0 && galat > 0) onGalatRef.current?.(galat);
    };

    const pekerja = async () => {
      while (berikut < tugas.length && !ac.signal.aborted) {
        const k = tugas[berikut++];
        const [jenis, kode] = k.split("|") as [JenisKode, string];
        try {
          const rows = await cariReferensiKode({ sistem: "idrg", jenis, q: kode }, ac.signal);
          if (ac.signal.aborted) return;
          const r = rows.find((x) => x.kode.toUpperCase() === kode);
          catat(k, r ? { kode: r.kode, deskripsi: r.deskripsi, berlakuInacbg: r.berlakuInacbg } : null);
        } catch {
          if (ac.signal.aborted) return;
          catat(k, "galat");
        }
      }
    };

    for (let n = 0; n < Math.min(PARALEL, tugas.length); n++) void pekerja();
    return () => ac.abort();
  }, [kunciEfek, putaran]);

  const ulang = useCallback(() => {
    for (const [k, h] of selesai.current) if (h === "galat") selesai.current.delete(k);
    setHasil((p) => new Map([...p].filter(([, h]) => h !== "galat")));
    setPutaran((n) => n + 1);
  }, []);

  return useMemo(() => {
    const status = new Map<string, StatusPadanan>();
    if (!aktif) return { klinis, status, ulang };
    for (const k of calon) {
      const h = hasil.get(k);
      if (h === undefined) status.set(k, "memuat");
      else if (h === "galat") status.set(k, "galat");
    }
    const isi = (jenis: JenisKode, kode: string): PadananImDTO | null => {
      const h = hasil.get(kunciPadanan(jenis, kode));
      return h && h !== "galat" ? h : null;
    };
    return {
      klinis: {
        diagnosa: klinis.diagnosa.map((d) => (d.padananIm ? d : { ...d, padananIm: isi("dx", d.kode) })),
        prosedur: klinis.prosedur.map((p) => (p.padananIm ? p : { ...p, padananIm: isi("px", p.kode) })),
      },
      status,
      ulang,
    };
  }, [aktif, calon, hasil, klinis, ulang]);
}
