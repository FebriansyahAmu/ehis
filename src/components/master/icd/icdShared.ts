/**
 * UI helpers untuk halaman master ICD-10 & ICD-9-CM (WHO) + ICD-10 IM & ICD-9-CM IM (Kemenkes).
 * Data: `@/lib/master/icdMock.ts`.
 *
 * Nada warna dikelompokkan per kategori: diagnosis = nada dingin (sky WHO · teal IM),
 * prosedur = nada hangat (amber WHO · orange IM). Kelompok WHO/IM selalu ikut sebagai teks
 * (lencana), bukan warna saja.
 */

import { BookMarked, BookText, ClipboardPlus, Stethoscope } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { IcdJenis } from "@/lib/master/icdMock";
import type { IcdKategoriDTO } from "@/lib/schemas/master/icd";

// ── Jenis config (untuk switcher di list) ────────────────

export interface JenisCfg {
  label: string;
  short: string;
  /** Sumber/kelompok kode — ditampilkan sebagai lencana teks. */
  kelompok: "WHO" | "IM";
  kategori: "Diagnosis" | "Prosedur";
  icon: LucideIcon;
  bg: string;
  text: string;
  dot: string;
  ring: string;
  /** Kelas status terpilih untuk kartu RadioGroup (data-[state=checked]). */
  checked: string;
  /** Kelas lingkar centang saat terpilih (group-data-[state=checked]). */
  checkDot: string;
  desc: string;
}

export const JENIS_CFG: Record<IcdJenis, JenisCfg> = {
  "ICD-10": {
    label: "ICD-10 (Diagnosis)",
    short: "ICD-10",
    kelompok: "WHO",
    kategori: "Diagnosis",
    icon: BookText,
    bg: "bg-sky-50",
    text: "text-sky-700",
    dot: "bg-sky-500",
    ring: "ring-sky-200",
    checked: "data-[state=checked]:bg-sky-50 data-[state=checked]:ring-2 data-[state=checked]:ring-sky-500",
    checkDot: "group-data-[state=checked]/jenis:bg-sky-600 group-data-[state=checked]/jenis:ring-sky-600",
    desc: "Klasifikasi diagnosis penyakit & masalah kesehatan terkait (WHO)",
  },
  "ICD-9": {
    label: "ICD-9-CM (Prosedur)",
    short: "ICD-9",
    kelompok: "WHO",
    kategori: "Prosedur",
    icon: Stethoscope,
    bg: "bg-amber-50",
    text: "text-amber-700",
    dot: "bg-amber-500",
    ring: "ring-amber-200",
    checked: "data-[state=checked]:bg-amber-50 data-[state=checked]:ring-2 data-[state=checked]:ring-amber-500",
    checkDot: "group-data-[state=checked]/jenis:bg-amber-600 group-data-[state=checked]/jenis:ring-amber-600",
    desc: "Klasifikasi prosedur klinis (clinical modification)",
  },
  "ICD-10-IM": {
    label: "ICD-10 IM (Diagnosis iDRG)",
    short: "ICD-10 IM",
    kelompok: "IM",
    kategori: "Diagnosis",
    icon: BookMarked,
    bg: "bg-teal-50",
    text: "text-teal-700",
    dot: "bg-teal-500",
    ring: "ring-teal-200",
    checked: "data-[state=checked]:bg-teal-50 data-[state=checked]:ring-2 data-[state=checked]:ring-teal-500",
    checkDot: "group-data-[state=checked]/jenis:bg-teal-600 group-data-[state=checked]/jenis:ring-teal-600",
    desc: "Modifikasi Indonesia (Kemenkes) — dasar koding diagnosis iDRG",
  },
  "ICD-9-IM": {
    label: "ICD-9-CM IM (Prosedur iDRG)",
    short: "ICD-9 IM",
    kelompok: "IM",
    kategori: "Prosedur",
    icon: ClipboardPlus,
    bg: "bg-orange-50",
    text: "text-orange-700",
    dot: "bg-orange-500",
    ring: "ring-orange-200",
    checked: "data-[state=checked]:bg-orange-50 data-[state=checked]:ring-2 data-[state=checked]:ring-orange-500",
    checkDot: "group-data-[state=checked]/jenis:bg-orange-600 group-data-[state=checked]/jenis:ring-orange-600",
    desc: "Modifikasi Indonesia (Kemenkes) — dasar koding prosedur iDRG",
  },
};

/** Urutan tampil: baris WHO lalu IM; kolom diagnosis lalu prosedur (grid 2 kolom). */
export const JENIS_LIST: IcdJenis[] = ["ICD-10", "ICD-9", "ICD-10-IM", "ICD-9-IM"];

// ── Saringan daftar: kategori × sumber ───────────────────

export type IcdKategori = IcdKategoriDTO;
/** Semua = WHO + IM berdampingan (baris IM berlabel). */
export type IcdSumber = "Semua" | "WHO" | "IM";

/** Jenis yang tampil di daftar untuk saringan aktif. */
export function jenisTerlihat(k: IcdKategori, s: IcdSumber): IcdJenis[] {
  const who: IcdJenis = k === "Diagnosis" ? "ICD-10" : "ICD-9";
  const im: IcdJenis = k === "Diagnosis" ? "ICD-10-IM" : "ICD-9-IM";
  return s === "Semua" ? [who, im] : s === "IM" ? [im] : [who];
}

/** Jenis bawaan untuk entri baru & import dari saringan aktif (Semua → WHO). */
export function jenisDariSaringan(k: IcdKategori, s: IcdSumber): IcdJenis {
  return jenisTerlihat(k, s === "Semua" ? "WHO" : s)[0];
}
