// ANT3 — posStore: owner konfigurasi Pos Antrian → Loket → Poli (mapping + CRUD).
// Pola useSyncExternalStore + localStorage, disinkronkan antartab: anjungan, board, dan Display biasanya
// dibuka di tab lain dari Pengaturan. Seed dari loketMock; saat backend ready → swap ke tabel
// `pos_antrian` / `loket` / `pos_poli`.

"use client";

import { useSyncExternalStore } from "react";
import { cariLoket, hurufKosong, type KelompokPasien, type PosConfig } from "./loketAntrean";
import { POS_ANTRIAN, type LoketRef } from "./loketMock";

export type { PosConfig } from "./loketAntrean";

const STORAGE_KEY = "ehis.pos.v2";
/** Versi sebelumnya: per tab, loketnya belum punya huruf. */
const KEY_LAMA = "ehis.pos.v1";

interface StoreState {
  pos: PosConfig[];
}

// Default mapping poli per pos (seed).
const SEED_POLI: Record<string, string[]> = {
  RJ: ["UMU", "INT", "JAN", "PAR", "SAR", "ANA", "THT", "MAT", "ORT", "GIG", "OBG"],
  BPJS: ["UMU", "INT", "JAN", "PAR", "BED", "SAR", "ANA", "THT", "MAT", "ORT", "GIG", "OBG"],
  PRI: ["UMU", "INT", "JAN", "MAT"],
};

const SEED_PASIEN_BARU: Record<string, KelompokPasien[]> = { RJ: ["Umum"], BPJS: ["BPJS"], PRI: ["Prioritas"] };

type PosMentah = Omit<PosConfig, "loket" | "pasienBaru"> & {
  pasienBaru?: KelompokPasien[];
  loket: (Omit<LoketRef, "huruf"> & { huruf?: string })[];
};

/** Loket tanpa huruf mendapat huruf berikutnya yang belum dipakai, urut pos lalu loket. */
function lengkapi(pos: readonly PosMentah[]): PosConfig[] {
  const terpakai = pos.flatMap((p) => p.loket.flatMap((l) => l.huruf ?? []));
  return pos.map((p) => ({
    ...p,
    pasienBaru: p.pasienBaru ?? SEED_PASIEN_BARU[p.kode] ?? [],
    loket: p.loket.map((l) => {
      const huruf = l.huruf ?? hurufKosong(terpakai);
      if (!l.huruf) terpakai.push(huruf);
      return { ...l, huruf };
    }),
  }));
}

function seed(): StoreState {
  return { pos: lengkapi(POS_ANTRIAN.map((p) => ({ ...p, poli: SEED_POLI[p.kode] ?? [] }))) };
}

let state: StoreState = load();
let snapshot: StoreState = state;
const listeners = new Set<() => void>();

// ── Persistence ────────────────────────────────────────────

function load(): StoreState {
  if (typeof window === "undefined") return seed();
  try {
    const baru = localStorage.getItem(STORAGE_KEY);
    const raw = baru ?? sessionStorage.getItem(KEY_LAMA);
    const pos = raw && (JSON.parse(raw) as { pos?: PosMentah[] }).pos;
    if (pos && pos.length > 0) {
      const hasil: StoreState = { pos: lengkapi(pos) };
      // Pengaturan lama langsung dipindah, supaya tab lain (anjungan, display) mengenal loket yang sama.
      if (!baru) localStorage.setItem(STORAGE_KEY, JSON.stringify(hasil));
      return hasil;
    }
  } catch {
    /* ignore */
  }
  return seed();
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

function terapkan(next: StoreState) {
  state = next;
  snapshot = next;
  listeners.forEach((l) => l());
}

function commit(next: StoreState) {
  terapkan(next);
  persist();
}

function setPos(pos: readonly PosMentah[]) {
  commit({ pos: lengkapi(pos) });
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) terapkan(load());
  });
}

function slugKode(nama: string, taken: string[]): string {
  const base = nama.replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase() || "POS";
  let kode = base;
  let n = 1;
  while (taken.includes(kode)) kode = `${base}${n++}`;
  return kode;
}

// ── CRUD Pos ───────────────────────────────────────────────

export function addPos(nama: string, awal: { loket?: number; poli?: string[]; pasienBaru?: KelompokPasien[] } = {}): string {
  const kode = slugKode(nama, state.pos.map((p) => p.kode));
  const loket: PosMentah["loket"] = [];
  for (let i = 1; i <= (awal.loket ?? 0); i++) loket.push({ kode: kodeLoketBaru(kode, loket), nama: `Loket ${i}` });
  setPos([...state.pos, { kode, nama, loket, poli: awal.poli ?? [], pasienBaru: awal.pasienBaru ?? [] }]);
  return kode;
}

/** Nama pos sudah dipakai pos lain (huruf besar/kecil dan spasi tepi diabaikan). */
export function namaPosTerpakai(nama: string, kecualiKode?: string): boolean {
  const n = nama.trim().toLowerCase();
  return state.pos.some((p) => p.kode !== kecualiKode && p.nama.trim().toLowerCase() === n);
}

export function renamePos(kode: string, nama: string) {
  setPos(state.pos.map((p) => (p.kode === kode ? { ...p, nama } : p)));
}

export function removePos(kode: string) {
  setPos(state.pos.filter((p) => p.kode !== kode));
}

// ── CRUD Loket ─────────────────────────────────────────────

/** Nomor urut tertinggi + 1 — bukan jumlah loket + 1, yang menghasilkan kode ganda sesudah ada yang dihapus. */
function kodeLoketBaru(posKode: string, loket: readonly { kode: string }[]): string {
  const maks = loket.reduce((m, l) => Math.max(m, Number(/(\d+)$/.exec(l.kode)?.[1] ?? 0)), 0);
  return `${posKode}-${String(maks + 1).padStart(2, "0")}`;
}

/** Mengembalikan huruf struk yang didapat loket baru. */
export function addLoket(posKode: string, nama: string): string | undefined {
  setPos(
    state.pos.map((p) =>
      p.kode === posKode ? { ...p, loket: [...p.loket, { kode: kodeLoketBaru(posKode, p.loket), nama }] } : p,
    ),
  );
  return getPosConfig(posKode)?.loket.at(-1)?.huruf;
}

function patchLoket(posKode: string, loketKode: string, patch: Partial<LoketRef>) {
  setPos(
    state.pos.map((p) =>
      p.kode === posKode ? { ...p, loket: p.loket.map((l) => (l.kode === loketKode ? { ...l, ...patch } : l)) } : p,
    ),
  );
}

export function renameLoket(posKode: string, loketKode: string, nama: string) {
  patchLoket(posKode, loketKode, { nama });
}

/** Loket tutup tidak dibagi nomor baru oleh anjungan; antreannya yang sudah ada tetap bisa dipanggil. */
export function setLoketTutup(posKode: string, loketKode: string, tutup: boolean) {
  patchLoket(posKode, loketKode, { tutup });
}

/** Ganti huruf struk satu loket. Bila sudah dipakai loket lain, kedua hurufnya bertukar. */
export function setHurufLoket(posKode: string, loketKode: string, huruf: string) {
  const lama = cariLoket(state.pos, { pos: posKode, loket: loketKode })?.loket.huruf;
  if (!lama || lama === huruf) return;
  setPos(
    state.pos.map((p) => ({
      ...p,
      loket: p.loket.map((l) =>
        p.kode === posKode && l.kode === loketKode ? { ...l, huruf } : l.huruf === huruf ? { ...l, huruf: lama } : l,
      ),
    })),
  );
}

export function removeLoket(posKode: string, loketKode: string) {
  setPos(
    state.pos.map((p) =>
      p.kode === posKode ? { ...p, loket: p.loket.filter((l) => l.kode !== loketKode) } : p,
    ),
  );
}

// ── Pasien baru dari anjungan ──────────────────────────────

export function togglePasienBaru(posKode: string, kelompok: KelompokPasien) {
  setPos(
    state.pos.map((p) =>
      p.kode !== posKode
        ? p
        : { ...p, pasienBaru: p.pasienBaru.includes(kelompok) ? p.pasienBaru.filter((k) => k !== kelompok) : [...p.pasienBaru, kelompok] },
    ),
  );
}

// ── Mapping Poli ───────────────────────────────────────────

export function togglePoli(posKode: string, poliKode: string) {
  setPos(
    state.pos.map((p) => {
      if (p.kode !== posKode) return p;
      const has = p.poli.includes(poliKode);
      return { ...p, poli: has ? p.poli.filter((k) => k !== poliKode) : [...p.poli, poliKode] };
    }),
  );
}

/** Tetapkan sekaligus poli yang dilayani satu pos (pilih semua / kosongkan). */
export function setPoliPos(posKode: string, poli: string[]) {
  setPos(state.pos.map((p) => (p.kode === posKode ? { ...p, poli } : p)));
}

export function resetPosConfig() {
  commit(seed());
}

// ── Reads (non-hook, baca state terkini) ───────────────────

export function getPosList(): PosConfig[] {
  return state.pos;
}

export function getPosConfig(kode: string): PosConfig | undefined {
  return state.pos.find((p) => p.kode === kode);
}

/** Label gabungan "Pendaftaran BPJS · Loket BPJS 1" dari state terkini. */
export function loketLabel(posKode: string, loketKode: string): string {
  const t = cariLoket(state.pos, { pos: posKode, loket: loketKode });
  return t ? `${t.pos.nama} · ${t.loket.nama}` : "—";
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
  return snapshot;
}

export function usePosStore(): PosConfig[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot).pos;
}
