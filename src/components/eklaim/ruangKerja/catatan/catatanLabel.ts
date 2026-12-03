// Label & helper tampilan catatan/komentar klaim (C-A23). Murni (tanpa React).

import type { CatatanKlaimDTO, TopikCatatan } from "@/lib/schemas/eklaim/catatan";

export const TOPIK_LABEL: Record<TopikCatatan, string> = {
  umum: "Umum",
  koding_idrg: "Koding iDRG",
  koding_inacbg: "Koding INA-CBG",
  tarif_rs: "Tarif RS",
  berkas: "Berkas",
};

export type SaringCatatan = "semua" | "terbuka" | "catatan" | "selesai";

export const cocokSaring = (c: CatatanKlaimDTO, s: SaringCatatan) =>
  s === "semua" || (s === "catatan" ? c.jenis === "catatan" : c.jenis === "komentar" && c.status === s);

export const komentarTerbuka = (daftar: CatatanKlaimDTO[]) => daftar.filter((c) => c.jenis === "komentar" && c.status === "terbuka").length;

/** "Rina Kartika" → "RK", "dr. Andi Pratama" → "AP". */
export function inisial(nama: string): string {
  const kata = nama
    .replace(/^(dr|drg|ns|apt)\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  return (kata[0]?.[0] ?? "?").toUpperCase() + (kata.length > 1 ? (kata.at(-1)?.[0] ?? "").toUpperCase() : "");
}

/** Ctrl/⌘+Enter = kirim (tidak bentrok dengan tombol konfirmasi IME). */
export const pintasanKirim = (e: { key: string; ctrlKey: boolean; metaKey: boolean }) => e.key === "Enter" && (e.ctrlKey || e.metaKey);
