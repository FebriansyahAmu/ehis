// Konfigurasi tampilan sub-tab Implementasi (warna kategori OTEK & status) + helper waktu lokal.
// Warna: Observasi sky · Terapeutik emerald · Edukasi amber · Kolaborasi teal (tanpa ungu/indigo).

import type {
  KategoriTindakan, Shift, StatusPelaksanaan,
} from "@/lib/keperawatan/implementasi/aturanImplementasi";
import { shiftDariJam } from "@/lib/keperawatan/implementasi/aturanImplementasi";
import type { AsuhanKeperawatanEntry } from "@/lib/data";

export const KATEGORI_UI: Record<KategoriTindakan, { label: string; dot: string; text: string; chip: string }> = {
  Observasi:  { label: "Observasi",  dot: "bg-sky-500",     text: "text-sky-700",     chip: "bg-sky-50 text-sky-700 ring-sky-200" },
  Terapeutik: { label: "Terapeutik", dot: "bg-emerald-500", text: "text-emerald-700", chip: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  Edukasi:    { label: "Edukasi",    dot: "bg-amber-500",   text: "text-amber-700",   chip: "bg-amber-50 text-amber-700 ring-amber-200" },
  Kolaborasi: { label: "Kolaborasi", dot: "bg-teal-500",    text: "text-teal-700",    chip: "bg-teal-50 text-teal-700 ring-teal-200" },
};

export const STATUS_UI: Record<StatusPelaksanaan, { label: string; chip: string; aktif: string }> = {
  Dilakukan:       { label: "Dilakukan",       chip: "bg-emerald-50 text-emerald-700 ring-emerald-200", aktif: "border-emerald-500 bg-emerald-50 text-emerald-800" },
  Ditunda:         { label: "Ditunda",         chip: "bg-amber-50 text-amber-700 ring-amber-200",       aktif: "border-amber-500 bg-amber-50 text-amber-800" },
  Tidak_Dilakukan: { label: "Tidak dilakukan", chip: "bg-red-50 text-red-700 ring-red-200",             aktif: "border-red-500 bg-red-50 text-red-800" },
};

export const SHIFT_UI: Record<Shift, string> = {
  Pagi:  "bg-amber-50 text-amber-700 ring-amber-200",
  Siang: "bg-sky-50 text-sky-700 ring-sky-200",
  Malam: "bg-slate-100 text-slate-600 ring-slate-200",
};

/** Frasa cepat respon per kategori (bisa disunting sesudah ditempel). */
export const FRASA_RESPON: Record<KategoriTindakan, string[]> = {
  Observasi:  ["Hasil: ", "Dalam batas normal", "Ada perubahan, dilaporkan ke DPJP"],
  Terapeutik: ["Pasien kooperatif", "Pasien tampak lebih nyaman", "Keluhan berkurang"],
  Edukasi:    ["Pasien dapat mengulang penjelasan (teach-back)", "Keluarga memahami", "Belum memahami, perlu diulang"],
  Kolaborasi: ["Sesuai instruksi, tidak ada reaksi", "Respon baik", "Dilaporkan ke DPJP"],
};

export const KATEGORI_URUT: KategoriTindakan[] = ["Observasi", "Terapeutik", "Edukasi", "Kolaborasi"];

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DDTHH:mm" lokal sekarang (kontrak DateTimePicker). */
export function sekarangLokal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Kunci hari lokal "YYYY-MM-DD" dari ISO. */
export function hariLokal(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function jamLokal(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function labelHari(key: string): string {
  const hariIni = hariLokal(new Date().toISOString());
  const kemarin = hariLokal(new Date(Date.now() - 86_400_000).toISOString());
  if (key === hariIni) return "Hari ini";
  if (key === kemarin) return "Kemarin";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

/**
 * Jendela shift berjalan [mulai, selesai) dalam waktu lokal. Shift Malam melewati tengah malam:
 * 21.00–06.00 → bila sekarang 02.00, mulainya kemarin 21.00.
 */
export function jendelaShift(now = new Date()): { shift: Shift; mulai: Date; selesai: Date } {
  const shift = shiftDariJam(now.getHours());
  const at = (hariGeser: number, jam: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + hariGeser);
    d.setHours(jam, 0, 0, 0);
    return d;
  };
  if (shift === "Pagi") return { shift, mulai: at(0, 6), selesai: at(0, 14) };
  if (shift === "Siang") return { shift, mulai: at(0, 14), selesai: at(0, 21) };
  return now.getHours() >= 21
    ? { shift, mulai: at(0, 21), selesai: at(1, 6) }
    : { shift, mulai: at(-1, 21), selesai: at(0, 6) };
}

/** Rencana tindakan SIKI satu asuhan, per kategori OTEK (baris kosong dibuang). */
export function rencanaTindakan(e: AsuhanKeperawatanEntry): Record<KategoriTindakan, string[]> {
  const bersih = (a: string[] | undefined) => (a ?? []).map((x) => x.trim()).filter(Boolean);
  return {
    Observasi: bersih(e.intervensi.observasi),
    Terapeutik: bersih(e.intervensi.terapeutik),
    Edukasi: bersih(e.intervensi.edukasi),
    Kolaborasi: bersih(e.intervensi.kolaborasi),
  };
}
