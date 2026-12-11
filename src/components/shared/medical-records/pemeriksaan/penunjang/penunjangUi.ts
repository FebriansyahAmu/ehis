// Token tampilan sub-tab Penunjang: nada klinis → kelas warna, ikon per jenis, label kategori.
// Aksen modul = indigo (selaras tab Pemeriksaan); emerald/amber/rose = status, tidak dipakai untuk dekorasi.

import { Activity, Brain, ClipboardList, Ear, Footprints, HeartPulse, Wind, Zap } from "lucide-react";
import type { Kategori, Nada } from "@/lib/pemeriksaan/penunjang";

export const IKON_JENIS: Record<string, IconComponent> = {
  EKG: Activity,
  Spirometri: Wind,
  EEG: Brain,
  EMG: Zap,
  Audiometri: Ear,
  Ekokardiografi: HeartPulse,
  "Treadmill Test": Footprints,
  Lainnya: ClipboardList,
};

/** Kelas opsi TERPILIH per nada (chip pilihan). */
export const NADA_TERPILIH: Record<Nada | "netral", string> = {
  netral: "bg-indigo-50 text-indigo-900 ring-1 ring-indigo-300",
  info: "bg-sky-50 text-sky-900 ring-1 ring-sky-300",
  normal: "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-300",
  waspada: "bg-amber-50 text-amber-900 ring-1 ring-amber-300",
  abnormal: "bg-rose-50 text-rose-900 ring-1 ring-rose-300",
  kritis: "bg-rose-600 text-white ring-1 ring-rose-600",
};

/** Kelas lencana / titik nilai turunan. */
export const NADA_LENCANA: Record<Nada, string> = {
  info: "bg-sky-50 text-sky-800 ring-sky-200",
  normal: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  waspada: "bg-amber-50 text-amber-800 ring-amber-200",
  abnormal: "bg-rose-50 text-rose-800 ring-rose-200",
  kritis: "bg-rose-600 text-white ring-rose-600",
};

export const NADA_TITIK: Record<Nada, string> = {
  info: "bg-sky-500",
  normal: "bg-emerald-500",
  waspada: "bg-amber-500",
  abnormal: "bg-rose-500",
  kritis: "bg-rose-600 ring-2 ring-rose-200",
};

export const NADA_LABEL: Record<Nada, string> = {
  info: "Info",
  normal: "Normal",
  waspada: "Perlu perhatian",
  abnormal: "Abnormal",
  kritis: "Kritis",
};

/**
 * Kategori kesan. Tiga warna status dengan bobot setara (latar -50, cincin -500, teks -900),
 * abnormal = red (bukan rose: rose-900 condong ke magenta/ungu).
 * `terpilih` = baris terpilih · `indikator` = lingkaran isi saat terpilih · `titik` = penanda warna saat belum dipilih.
 */
export const KATEGORI: { v: Kategori; label: string; ket: string; terpilih: string; indikator: string; titik: string }[] = [
  {
    v: "normal",
    label: "Normal",
    ket: "Dalam batas normal",
    terpilih: "bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500 hover:bg-emerald-50",
    indikator: "border-emerald-600 bg-emerald-600 text-white",
    titik: "bg-emerald-500",
  },
  {
    v: "borderline",
    label: "Borderline",
    ket: "Di batas, perlu diulang",
    terpilih: "bg-amber-50 text-amber-900 ring-2 ring-amber-500 hover:bg-amber-50",
    indikator: "border-amber-500 bg-amber-500 text-white",
    titik: "bg-amber-500",
  },
  {
    v: "abnormal",
    label: "Abnormal",
    ket: "Ada temuan bermakna",
    terpilih: "bg-red-50 text-red-900 ring-2 ring-red-500 hover:bg-red-50",
    indikator: "border-red-600 bg-red-600 text-white",
    titik: "bg-red-500",
  },
];

export const KATEGORI_LENCANA: Record<Kategori, string> = {
  normal: NADA_LENCANA.normal,
  borderline: NADA_LENCANA.waspada,
  abnormal: "bg-red-50 text-red-800 ring-red-200",
};

/** Area sentuh diperluas di layar sentuh (tombol xs tetap kecil secara visual). */
export const SENTUH = "relative pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2";
