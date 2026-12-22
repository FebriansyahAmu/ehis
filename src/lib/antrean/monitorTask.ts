// Logika murni Monitoring task Antrol (tanpa React, diuji): urutan task per antrean, ringkasan
// status kirim, batas waktu koreksi (monoton), dan lama tiap tahap dari jarak antar task.
// Dipakai antreanStore (validasi koreksi) dan halaman Monitoring (tampilan) — satu aturan.

import { TASK_SEQUENCE, type AntreanRecord, type KirimStatus, type TaskId, type TaskLog } from "./types";

// ── Urutan & ringkasan kirim ───────────────────────────────

/** Task yang relevan untuk antrean ini; 99 hanya bila memang terjadi. */
export function urutanTask(rec: Pick<AntreanRecord, "jenisPasien" | "tasks">): TaskId[] {
  const seq = TASK_SEQUENCE[rec.jenisPasien];
  return rec.tasks.some((t) => t.taskid === 99) ? [...seq, 99] : [...seq];
}

/** Antrol BPJS menolak antrean tanpa poli dan dokter; task-nya menunggu sampai loket mengisinya. */
export const siapLapor = (rec: Pick<AntreanRecord, "poli" | "dokter">): boolean => rec.poli !== "" && rec.dokter !== "";

export type JumlahKirim = Record<KirimStatus, number>;

export function jumlahKirim(tasks: readonly TaskLog[]): JumlahKirim {
  const n: JumlahKirim = { terkirim: 0, pending: 0, gagal: 0 };
  for (const t of tasks) n[t.kirim] += 1;
  return n;
}

/** Keadaan satu antrean: gagal menang atas antre; "kosong" = belum ada task sama sekali. */
export type KeadaanKirim = "gagal" | "pending" | "lengkap" | "kosong";

export function keadaanKirim(tasks: readonly TaskLog[]): KeadaanKirim {
  if (tasks.length === 0) return "kosong";
  const n = jumlahKirim(tasks);
  return n.gagal > 0 ? "gagal" : n.pending > 0 ? "pending" : "lengkap";
}

const URUT_KEADAAN: Record<KeadaanKirim, number> = { gagal: 0, pending: 1, lengkap: 2, kosong: 3 };

/** Yang perlu tindakan di atas (gagal → antre), lalu yang terbaru. */
export function urutkanMonitor(list: readonly AntreanRecord[]): AntreanRecord[] {
  return [...list].sort(
    (a, b) => URUT_KEADAAN[keadaanKirim(a.tasks)] - URUT_KEADAAN[keadaanKirim(b.tasks)] || b.createdAt - a.createdAt,
  );
}

export interface RingkasanMonitor {
  task: JumlahKirim & { total: number };
  antrean: Record<KeadaanKirim, number>;
  /** Persen task yang sudah diterima BPJS, dibulatkan ke bawah; null bila belum ada task. */
  kepatuhan: number | null;
}

export function ringkasMonitor(list: readonly AntreanRecord[]): RingkasanMonitor {
  const task = { terkirim: 0, pending: 0, gagal: 0, total: 0 };
  const antrean: Record<KeadaanKirim, number> = { gagal: 0, pending: 0, lengkap: 0, kosong: 0 };
  for (const rec of list) {
    const n = jumlahKirim(rec.tasks);
    task.terkirim += n.terkirim;
    task.pending += n.pending;
    task.gagal += n.gagal;
    task.total += rec.tasks.length;
    antrean[keadaanKirim(rec.tasks)] += 1;
  }
  // Dibulatkan ke bawah: 99,6% tidak boleh tampil sebagai 100% selama masih ada yang belum terkirim.
  return { task, antrean, kepatuhan: task.total > 0 ? Math.floor((task.terkirim / task.total) * 100) : null };
}

// ── Lama tiap tahap ────────────────────────────────────────

export interface TahapWaktu {
  key: string;
  label: string;
  jenis: "tunggu" | "layan";
  dari: TaskId;
  ke: TaskId;
}

export const TAHAP_WAKTU: readonly TahapWaktu[] = [
  { key: "tunggu-admisi", label: "Tunggu admisi", jenis: "tunggu", dari: 1, ke: 2 },
  { key: "layan-admisi", label: "Layanan admisi", jenis: "layan", dari: 2, ke: 3 },
  { key: "tunggu-poli", label: "Tunggu poli", jenis: "tunggu", dari: 3, ke: 4 },
  { key: "layan-poli", label: "Layanan poli", jenis: "layan", dari: 4, ke: 5 },
  { key: "tunggu-farmasi", label: "Tunggu farmasi", jenis: "tunggu", dari: 5, ke: 6 },
  { key: "layan-farmasi", label: "Layanan farmasi", jenis: "layan", dari: 6, ke: 7 },
];

export interface LamaTahap extends TahapWaktu {
  /** Median ms; null bila belum ada antrean yang melewati tahap ini. */
  median: number | null;
  n: number;
}

function median(nilai: number[]): number | null {
  if (nilai.length === 0) return null;
  const s = [...nilai].sort((a, b) => a - b);
  const t = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[t] : (s[t - 1] + s[t]) / 2;
}

const waktuTask = (rec: AntreanRecord, id: TaskId) => rec.tasks.find((t) => t.taskid === id)?.waktu;

export function lamaTahap(list: readonly AntreanRecord[]): LamaTahap[] {
  return TAHAP_WAKTU.map((tahap) => {
    const lama: number[] = [];
    for (const rec of list) {
      const a = waktuTask(rec, tahap.dari);
      const b = waktuTask(rec, tahap.ke);
      if (a !== undefined && b !== undefined && b >= a) lama.push(b - a);
    }
    return { ...tahap, median: median(lama), n: lama.length };
  });
}

/** Acuan mutu nasional waktu tunggu rawat jalan: ≤ 60 menit sampai dilayani di poli. */
export const BATAS_TUNGGU_POLI_MS = 60 * 60_000;

/** Antrean yang sudah dilayani poli, dan berapa di antaranya dalam batas sejak check-in (task 1 / 3). */
export function tungguSampaiPoli(list: readonly AntreanRecord[]): { n: number; tepat: number } {
  let n = 0;
  let tepat = 0;
  for (const rec of list) {
    const mulai = waktuTask(rec, TASK_SEQUENCE[rec.jenisPasien][0]);
    const poli = waktuTask(rec, 4);
    if (mulai === undefined || poli === undefined) continue;
    n += 1;
    if (poli - mulai <= BATAS_TUNGGU_POLI_MS) tepat += 1;
  }
  return { n, tepat };
}

// ── Koreksi waktu ──────────────────────────────────────────

export interface UrutanWaktu {
  jenisPasien: AntreanRecord["jenisPasien"];
  tasks: readonly Pick<TaskLog, "taskid" | "waktu">[];
}

export interface BatasWaktu {
  min?: { taskid: TaskId; waktu: number };
  max?: { taskid: TaskId; waktu: number };
}

/** Tetangga terdekat yang membatasi koreksi: task sebelum (≥) dan sesudah (≤) yang sudah terjadi. */
export function batasWaktu(rec: UrutanWaktu, taskid: TaskId): BatasWaktu {
  const seq = TASK_SEQUENCE[rec.jenisPasien];
  const pos = (id: TaskId) => (id === 99 ? seq.length : seq.indexOf(id));
  const batas: BatasWaktu = {};
  for (const t of rec.tasks) {
    if (t.taskid === taskid) continue;
    if (pos(t.taskid) < pos(taskid)) {
      if (!batas.min || t.waktu > batas.min.waktu) batas.min = { taskid: t.taskid, waktu: t.waktu };
    } else if (!batas.max || t.waktu < batas.max.waktu) {
      batas.max = { taskid: t.taskid, waktu: t.waktu };
    }
  }
  return batas;
}

const detik = (ms: number) => Math.floor(ms / 1000);

export type HasilWaktu = { ok: true; waktu: number } | { ok: false; error: string };

/**
 * Periksa waktu hasil ketikan (ketelitian detik). Task tersimpan sampai milidetik, jadi waktu yang
 * jatuh di detik yang sama dengan tetangganya dijepit ke tetangga itu, bukan ditolak.
 */
export function periksaWaktu(
  rec: UrutanWaktu,
  taskid: TaskId,
  waktu: number,
  sekarang: number,
): HasilWaktu {
  if (!Number.isFinite(waktu)) return { ok: false, error: "Waktu tidak terbaca" };
  const { min, max } = batasWaktu(rec, taskid);
  if (min && detik(waktu) < detik(min.waktu)) return { ok: false, error: `Lebih awal dari task ${min.taskid}` };
  if (max && detik(waktu) > detik(max.waktu)) return { ok: false, error: `Melewati task ${max.taskid}` };
  if (detik(waktu) > detik(sekarang)) return { ok: false, error: "Waktu belum terjadi" };
  let w = waktu;
  if (min) w = Math.max(w, min.waktu);
  if (max) w = Math.min(w, max.waktu);
  return { ok: true, waktu: w };
}

/** "8:05", "08.05.30", atau "080530" → jam pada tanggal `acuan` (ms, zona lokal); null bila tak terbaca. */
export function parseJam(teks: string, acuan: number): number | null {
  const v = teks.trim();
  const m = /^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?$/.exec(v) ?? /^(\d{2})(\d{2})(\d{2})?$/.exec(v);
  if (!m) return null;
  const [j, mnt, dtk] = [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
  if (j > 23 || mnt > 59 || dtk > 59) return null;
  const d = new Date(acuan);
  d.setHours(j, mnt, dtk, 0);
  return d.getTime();
}
