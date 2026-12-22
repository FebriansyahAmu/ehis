// Rancangan hak akses Antrean (peran × izin). BELUM ditegakkan: yang berlaku hanya gerbang modul
// `registration.loket` (RBAC server). Disimpan di sesi peramban agar rancangan tak hilang saat pindah
// tab. TODO(RBAC): pindah ke resource `antrean.*` + PermissionMatrix di Mapping Hub, lalu hapus store ini.

"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "ehis.antrean.akses.v1";

export const PERAN_ANTREAN = [
  { kode: "admin", nama: "Admin antrean", ket: "Mengelola pengaturan dan semua aksi" },
  { kode: "admisi", nama: "Petugas admisi", ket: "Operasional loket harian" },
  { kode: "supervisor", nama: "Supervisor", ket: "Memantau dan membatalkan antrean" },
  { kode: "viewer", nama: "Penampil", ket: "Hanya melihat daftar dan layar display" },
] as const;

export const IZIN_ANTREAN = [
  { kode: "loket", nama: "Buka/tutup loket" },
  { kode: "panggil", nama: "Panggil antrean" },
  { kode: "respon", nama: "Respon kedatangan" },
  { kode: "batal", nama: "Batal/tidak hadir" },
  { kode: "pengaturan", nama: "Kelola pengaturan" },
] as const;

export type RancanganAkses = Record<string, readonly string[]>;

export const RANCANGAN_BAWAAN: RancanganAkses = {
  admin: ["loket", "panggil", "respon", "batal", "pengaturan"],
  admisi: ["loket", "panggil", "respon", "batal"],
  supervisor: ["panggil", "batal"],
  viewer: [],
};

let state: RancanganAkses = load();
const listeners = new Set<() => void>();

function load(): RancanganAkses {
  if (typeof window === "undefined") return RANCANGAN_BAWAAN;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) return { ...RANCANGAN_BAWAAN, ...(JSON.parse(raw) as RancanganAkses) };
  } catch {
    /* ignore */
  }
  return RANCANGAN_BAWAAN;
}

function commit(next: RancanganAkses) {
  state = next;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function toggleIzin(peran: string, izin: string) {
  const kini = state[peran] ?? [];
  commit({ ...state, [peran]: kini.includes(izin) ? kini.filter((i) => i !== izin) : [...kini, izin] });
}

export function resetRancangan() {
  commit(RANCANGAN_BAWAAN);
}

/** Jumlah sel yang berbeda dari rancangan bawaan. */
export function jumlahUbahan(r: RancanganAkses): number {
  let n = 0;
  for (const p of PERAN_ANTREAN)
    for (const i of IZIN_ANTREAN) if ((r[p.kode] ?? []).includes(i.kode) !== (RANCANGAN_BAWAAN[p.kode] ?? []).includes(i.kode)) n += 1;
  return n;
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useRancanganAkses(): RancanganAkses {
  return useSyncExternalStore(subscribe, () => state, () => RANCANGAN_BAWAAN);
}
