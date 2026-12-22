"use client";

// ANT7 — Helper Display antrean: derivasi panggilan + waktu berjalan + pengumuman suara (TTS)
// + deteksi diam (kontrol layar disembunyikan) + layar tetap menyala + ukuran kisi kotak.
// Layar ini publik: data panggilan sengaja TIDAK membawa nama pasien.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { susunKisi, type Kisi, type OpsiKisi } from "@/lib/antrean/display/susunan";
import type { PosConfig } from "@/lib/antrean/posStore";
import type { PanggilanRef } from "@/lib/antrean/loketStore";
import type { AntreanRecord } from "@/lib/antrean/types";

export interface DisplayCall {
  kodebooking: string;
  nomorAntrean: string;
  /** Poliklinik tujuan, atau "pendaftaran pasien baru" bila polinya belum dipilih. */
  poli: string;
  loket: string;
  /** Nama pos tempat loket berada; kosong bila panggilan tidak mencatat loketnya. */
  pos: string;
  calledAt: number;
  recalls: number;
}

/** Tanda tangan panggilan (berubah saat ada panggilan/recall baru) → pemicu sorot + TTS. */
export function callSignature(call: DisplayCall | undefined): string {
  return call ? `${call.kodebooking}#${call.recalls}@${call.calledAt}` : "";
}

/**
 * Susun daftar panggilan untuk Display dari status `DipanggilAdmisi`.
 * Loket diambil dari panggilan loket bila ada; fallback "Loket Pendaftaran".
 * Urut terbaru di depan (calls[0] = panggilan utama).
 */
export function buildCalls(
  byKode: Record<string, AntreanRecord>,
  panggilan: Record<string, PanggilanRef>,
  daftarPos: readonly PosConfig[],
): DisplayCall[] {
  const out: DisplayCall[] = [];
  for (const rec of Object.values(byKode)) {
    if (rec.status !== "DipanggilAdmisi") continue;
    const p = panggilan[rec.kodebooking];
    const pos = daftarPos.find((x) => x.kode === p?.pos);
    const loket = pos?.loket.find((l) => l.kode === p?.loket);
    const lastTaskWaktu = rec.tasks.reduce((m, t) => Math.max(m, t.waktu), 0);
    out.push({
      kodebooking: rec.kodebooking,
      nomorAntrean: rec.nomorAntrean,
      poli: rec.poli || "pendaftaran pasien baru",
      loket: loket?.nama ?? "Loket Pendaftaran",
      pos: loket && pos ? pos.nama : "",
      calledAt: p?.calledAt ?? (lastTaskWaktu || rec.createdAt),
      recalls: p?.recalls ?? 0,
    });
  }
  return out.sort((a, b) => b.calledAt - a.calledAt);
}

function tiapDetik(cb: () => void) {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
}

/** Waktu sekarang dibulatkan ke `langkah` ms (render ulang hanya saat nilainya berganti). null di server. */
export function useWaktu(langkah: number): Date | null {
  const ms = useSyncExternalStore(tiapDetik, () => Math.floor(Date.now() / langkah) * langkah, () => 0);
  return ms === 0 ? null : new Date(ms);
}

/** Pengumuman suara (Web Speech API, id-ID), aktif hanya saat `enabled`. `bicara` = sedang mengumumkan. */
export function useAnnouncer(enabled: boolean) {
  const [bicara, setBicara] = useState(false);
  const enabledRef = useRef(enabled);
  const kini = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    enabledRef.current = enabled;
    if (!enabled) window.speechSynthesis?.cancel();
  }, [enabled]);

  const umumkan = useCallback((text: string) => {
    if (!enabledRef.current || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "id-ID";
    u.rate = 0.95;
    u.pitch = 1;
    // Pengumuman yang dibatalkan ikut mengirim onerror → abaikan bila sudah diganti yang baru.
    const usai = () => {
      if (kini.current === u) setBicara(false);
    };
    u.onstart = () => setBicara(true);
    u.onend = usai;
    u.onerror = usai;
    kini.current = u;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }, []);

  return { umumkan, bicara };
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
