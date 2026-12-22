// Daftar putar video layar display. Berkas disimpan di browser perangkat ini (IndexedDB), tidak
// diunggah ke server: tiap TV punya daftarnya sendiri dan tetap memutar saat jaringan putus.
// Isi berkas (`isi`) dipisah dari keterangannya (`info`) agar memuat daftar tidak menyentuh berkas.

"use client";

import { useSyncExternalStore } from "react";

export interface VideoDisplay {
  id: string;
  nama: string;
  ukuran: number;
  lebar: number;
  tinggi: number;
  durasi: number;
  aktif: boolean;
  urutan: number;
}

interface StateVideo {
  daftar: VideoDisplay[];
  siap: boolean;
  galat: string | null;
}

const DB = "ehis-display";
const AWAL: StateVideo = { daftar: [], siap: false, galat: null };

let state: StateVideo = AWAL;
let bukaan: Promise<IDBDatabase> | null = null;
const listeners = new Set<() => void>();

function tetapkan(next: StateVideo) {
  state = next;
  listeners.forEach((l) => l());
}

// ── IndexedDB ──────────────────────────────────────────────

function buka(): Promise<IDBDatabase> {
  bukaan ??= new Promise<IDBDatabase>((ok, gagal) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("info", { keyPath: "id" });
      r.result.createObjectStore("isi");
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => gagal(r.error);
  }).catch((e: unknown) => {
    bukaan = null; // boleh dicoba lagi
    throw e;
  });
  return bukaan;
}

function hasil<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, gagal) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => gagal(r.error);
  });
}

/** Jalankan tulisan dalam satu transaksi, lalu muat ulang daftar dari database. */
async function tulis(kerja: (info: IDBObjectStore, isi: IDBObjectStore) => void) {
  const tx = (await buka()).transaction(["info", "isi"], "readwrite");
  const usai = new Promise<void>((ok, gagal) => {
    tx.oncomplete = () => ok();
    tx.onabort = () => gagal(tx.error);
  });
  kerja(tx.objectStore("info"), tx.objectStore("isi"));
  await usai;
  await muatVideo();
}

export async function muatVideo() {
  try {
    const semua = await hasil<VideoDisplay[]>((await buka()).transaction("info").objectStore("info").getAll());
    tetapkan({ daftar: semua.toSorted((a, b) => a.urutan - b.urutan), siap: true, galat: null });
  } catch {
    tetapkan({ ...state, siap: true, galat: "Penyimpanan browser tidak bisa dibuka. Video tidak tersedia di mode penyamaran." });
  }
}

export async function isiVideo(id: string): Promise<Blob | undefined> {
  return hasil<Blob | undefined>((await buka()).transaction("isi").objectStore("isi").get(id));
}

// ── Aksi ───────────────────────────────────────────────────

/** Baca ukuran gambar & durasi. Menolak berkas yang tidak bisa diputar browser ini. */
function periksaVideo(file: File): Promise<Pick<VideoDisplay, "lebar" | "tinggi" | "durasi">> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  return new Promise<Pick<VideoDisplay, "lebar" | "tinggi" | "durasi">>((ok, gagal) => {
    const tolak = () => gagal(new Error("Format tidak didukung browser ini. Pakai MP4 (H.264) atau WebM."));
    const batas = setTimeout(tolak, 15_000);
    v.preload = "metadata";
    v.muted = true;
    v.onloadedmetadata = () => {
      clearTimeout(batas);
      // Lebar 0 = hanya suara, atau codec gambar tidak dikenali.
      if (v.videoWidth > 0) ok({ lebar: v.videoWidth, tinggi: v.videoHeight, durasi: v.duration });
      else tolak();
    };
    v.onerror = () => {
      clearTimeout(batas);
      tolak();
    };
    v.src = url;
  }).finally(() => {
    v.removeAttribute("src");
    v.load();
    URL.revokeObjectURL(url);
  });
}

/** Simpan satu berkas ke daftar putar. Melempar Error berpesan siap tampil bila gagal. */
export async function tambahVideo(file: File): Promise<void> {
  const ukuranGambar = await periksaVideo(file);
  const ruang = await ruangVideo();
  const penuh = new Error("Ruang penyimpanan browser tidak cukup. Hapus video lama atau pakai berkas yang lebih kecil.");
  if (ruang && file.size > ruang.kuota - ruang.terpakai) throw penuh;
  // Minta penyimpanan tetap agar browser tidak membuang video saat disk hampir penuh.
  await navigator.storage?.persist?.().catch(() => false);
  const info: VideoDisplay = {
    id: crypto.randomUUID?.() ?? `v-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    nama: file.name.replace(/\.[^.]+$/, ""),
    ukuran: file.size,
    ...ukuranGambar,
    aktif: true,
    urutan: state.daftar.reduce((m, v) => Math.max(m, v.urutan), 0) + 1,
  };
  try {
    await tulis((i, isi) => {
      i.put(info);
      isi.put(file, info.id);
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "QuotaExceededError") throw penuh;
    throw new Error("Video tidak bisa disimpan di perangkat ini.");
  }
}

export function setAktifVideo(id: string, aktif: boolean) {
  const v = state.daftar.find((x) => x.id === id);
  return v ? tulis((info) => info.put({ ...v, aktif })) : Promise.resolve();
}

/** Tukar posisi dengan video sebelum (-1) atau sesudahnya (1). */
export function geserVideo(id: string, arah: -1 | 1) {
  const i = state.daftar.findIndex((x) => x.id === id);
  const a = state.daftar[i];
  const b = state.daftar[i + arah];
  if (!a || !b) return Promise.resolve();
  return tulis((info) => {
    info.put({ ...a, urutan: b.urutan });
    info.put({ ...b, urutan: a.urutan });
  });
}

export function hapusVideo(id: string) {
  return tulis((info, isi) => {
    info.delete(id);
    isi.delete(id);
  });
}

export async function ruangVideo(): Promise<{ terpakai: number; kuota: number } | null> {
  try {
    const { usage, quota } = await navigator.storage.estimate();
    return usage === undefined || quota === undefined ? null : { terpakai: usage, kuota: quota };
  } catch {
    return null;
  }
}

// ── Hook ───────────────────────────────────────────────────

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!state.siap && listeners.size === 1) void muatVideo();
  return () => listeners.delete(cb);
}

export function useVideoDisplay(): StateVideo {
  return useSyncExternalStore(subscribe, () => state, () => AWAL);
}
