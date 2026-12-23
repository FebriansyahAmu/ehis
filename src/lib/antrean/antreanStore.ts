// ANT1.2 + ANT1.3 — antreanStore: owner antrean + TaskID engine.
// Pola useSyncExternalStore + sessionStorage (sama seperti registrationStore).
// emitTask = state machine: idempoten + guard urutan (Baru/Lama) + clamp monoton + outbox (stub).

"use client";

import { useSyncExternalStore } from "react";
import { TASK_SEQUENCE } from "./aturan/task";
import type { AntreanRecord, AntreanStatus, TaskId, TaskLog } from "./types";

const STORAGE_KEY = "ehis.antrean.v6";

interface StoreState {
  byKode: Record<string, AntreanRecord>;
  counters: Record<string, number>; // angka terakhir per awalan (huruf loket / kode poli)
  seq: number;                       // urutan kodebooking harian
}

const EMPTY: StoreState = { byKode: {}, counters: {}, seq: 0 };

let state: StoreState = load();
let snapshot: StoreState = state;
const listeners = new Set<() => void>();

// ── Persistence ────────────────────────────────────────────

function load(): StoreState {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<StoreState>;
      return { byKode: p.byKode ?? {}, counters: p.counters ?? {}, seq: p.seq ?? 0 };
    }
  } catch {
    /* ignore */
  }
  return { byKode: {}, counters: {}, seq: 0 };
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

function commit(next: StoreState) {
  state = next;
  snapshot = next;
  persist();
  listeners.forEach((l) => l());
}

function patchRecord(kodebooking: string, patch: Partial<AntreanRecord>) {
  const rec = state.byKode[kodebooking];
  if (!rec) return;
  commit({
    ...state,
    byKode: { ...state.byKode, [kodebooking]: { ...rec, ...patch } },
  });
}

// ── TaskID engine ──────────────────────────────────────────

/** TaskID berikutnya yang sah untuk record ini (null bila sudah selesai semua). */
function nextExpectedTask(rec: AntreanRecord): TaskId | null {
  const emitted = new Set(rec.tasks.map((t) => t.taskid));
  const seq = TASK_SEQUENCE[rec.jenisPasien];
  return seq.find((id) => !emitted.has(id)) ?? null;
}

/**
 * Emit TaskID → outbox (push updatewaktu BPJS).
 * Guard: idempoten · urutan sah (Baru 1→7, Lama 3→7; 99 kapan saja) · monoton (clamp).
 * Mengembalikan TaskLog yang dibuat, atau null bila ditolak/skip.
 */
export function emitTask(kodebooking: string, taskid: TaskId, waktu: number = Date.now()): TaskLog | null {
  const rec = state.byKode[kodebooking];
  if (!rec) {
    console.warn(`[antrean] emitTask: kodebooking ${kodebooking} tidak ditemukan`);
    return null;
  }
  // Idempoten
  if (rec.tasks.some((t) => t.taskid === taskid)) return null;

  // Guard urutan (99 = terminal, boleh kapan saja)
  if (taskid !== 99) {
    const expected = nextExpectedTask(rec);
    if (taskid !== expected) {
      console.warn(`[antrean] emitTask: task ${taskid} out-of-order untuk ${kodebooking} (harusnya ${expected})`);
      return null;
    }
  }

  // Clamp monoton: waktu(Tn) ≥ waktu task terakhir + 1ms
  const last = rec.tasks.reduce((m, t) => Math.max(m, t.waktu), 0);
  const w = Math.max(waktu, last + 1);

  const task: TaskLog = { taskid, waktu: w, kirim: "pending", attempts: 0 };
  patchRecord(kodebooking, { tasks: [...rec.tasks, task] });

  // Outbox (stub) — backend: POST /antrean/task → updatewaktu (cons-id/secret).
  void sendToOutbox(kodebooking, taskid);
  return task;
}

/** Stub outbox: mock WS selalu sukses. Antrean yang belum punya poli & dokter tetap "pending". */
function sendToOutbox(kodebooking: string, taskid: TaskId) {
  const rec = state.byKode[kodebooking];
  if (!rec?.poli || !rec.dokter) return;
  patchRecord(kodebooking, {
    tasks: rec.tasks.map((t) =>
      t.taskid === taskid ? { ...t, kirim: "terkirim" as const, attempts: t.attempts + 1 } : t,
    ),
  });
}

// ── Convenience transitions ────────────────────────────────

export function setStatus(kodebooking: string, status: AntreanStatus) {
  patchRecord(kodebooking, { status });
}

// ── Reads ──────────────────────────────────────────────────

function getAllAntrean(): AntreanRecord[] {
  return Object.values(state.byKode).sort((a, b) => b.createdAt - a.createdAt);
}

export function getAntreanByPasien(noRM: string): AntreanRecord[] {
  return getAllAntrean().filter((a) => a.pasien.noRM === noRM);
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
  return EMPTY;
}

export function useAntreanStore(): StoreState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
