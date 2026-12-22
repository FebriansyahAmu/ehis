// ANT1.2 + ANT1.3 — antreanStore: owner antrean + TaskID engine.
// Pola useSyncExternalStore + sessionStorage (sama seperti registrationStore).
// emitTask = state machine: idempoten + guard urutan (Baru/Lama) + clamp monoton + outbox (stub).

"use client";

import { useSyncExternalStore } from "react";
import { periksaWaktu, siapLapor } from "./monitorTask";
import {
  type AntreanRecord,
  type AntreanStatus,
  type TaskId,
  type TaskLog,
  TASK_SEQUENCE,
} from "./types";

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
  if (!rec || !siapLapor(rec)) return;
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

// ── Monitoring (ANT5) ──────────────────────────────────────

/**
 * Kirim ulang task ke outbox BPJS (perbaiki compliance bila WS sempat gagal).
 * Mock: selalu sukses → kirim "terkirim", attempts+1, error dibersihkan. `false` bila belum siap dilaporkan.
 */
export function resendTask(kodebooking: string, taskid: TaskId): boolean {
  const rec = state.byKode[kodebooking];
  if (!rec || !siapLapor(rec)) return false;
  if (!rec.tasks.some((t) => t.taskid === taskid)) return false;
  patchRecord(kodebooking, {
    tasks: rec.tasks.map((t) =>
      t.taskid === taskid
        ? { ...t, kirim: "terkirim" as const, attempts: t.attempts + 1, error: undefined }
        : t,
    ),
  });
  return true;
}

/** Kirim ulang semua task yang belum diterima BPJS dan sudah siap dilaporkan (seluruh antrean, atau satu). Mengembalikan jumlahnya. */
export function resendBelumTerkirim(kodebooking?: string): number {
  let n = 0;
  const byKode = { ...state.byKode };
  for (const rec of Object.values(state.byKode)) {
    if ((kodebooking && rec.kodebooking !== kodebooking) || !siapLapor(rec)) continue;
    const belum = rec.tasks.filter((t) => t.kirim !== "terkirim").length;
    if (belum === 0) continue;
    n += belum;
    byKode[rec.kodebooking] = {
      ...rec,
      tasks: rec.tasks.map((t) =>
        t.kirim === "terkirim" ? t : { ...t, kirim: "terkirim" as const, attempts: t.attempts + 1, error: undefined },
      ),
    };
  }
  if (n > 0) commit({ ...state, byKode });
  return n;
}

/**
 * Koreksi waktu sebuah task secara manual (aturan batas: monitorTask.periksaWaktu). Task yang
 * waktunya berubah kembali "pending": BPJS masih memegang waktu lama sampai dikirim ulang.
 */
export function editTaskWaktu(
  kodebooking: string,
  taskid: TaskId,
  waktu: number,
): { ok: boolean; error?: string } {
  const rec = state.byKode[kodebooking];
  if (!rec) return { ok: false, error: "Antrean tidak ditemukan" };
  const hasil = periksaWaktu(rec, taskid, waktu, Date.now());
  if (!hasil.ok) return hasil;
  patchRecord(kodebooking, {
    tasks: rec.tasks.map((t) =>
      t.taskid === taskid && t.waktu !== hasil.waktu
        ? { ...t, waktu: hasil.waktu, kirim: "pending" as const, error: undefined }
        : t,
    ),
  });
  return { ok: true };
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
