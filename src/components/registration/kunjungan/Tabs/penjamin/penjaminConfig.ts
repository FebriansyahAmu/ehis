// Konfigurasi tab "Ubah Penjamin": jenis penjamin (pilihan UI) → enum kanonik, nada ikon, helper format.
//
// Komposisi warna: aksen tab = emerald (pilihan terpilih, tombol utama). Tiap JENIS hanya punya warna
// kotak ikon yang lembut (emerald / slate / teal / sky) sebagai penanda identitas. Warna semantik
// lintas tab: amber = perubahan belum disimpan, emerald = terverifikasi / SEP terbit, rose = galat.

import { HardHat, HeartPulse, ShieldCheck, Wallet, type LucideIcon } from "lucide-react";
import type { TipePenjamin } from "@/lib/data";

export type PenjaminType = "bpjs-jkn" | "umum" | "bpjs-naker" | "asuransi";

export interface PenjaminOpt {
  id: PenjaminType;
  label: string;
  sub: string;
  icon: LucideIcon;
  /** Kotak ikon (latar + warna ikon). */
  ikon: string;
}

export const PENJAMIN_OPTS: readonly PenjaminOpt[] = [
  { id: "bpjs-jkn", label: "BPJS / JKN", sub: "KIS · SEP diterbitkan", icon: HeartPulse, ikon: "bg-emerald-50 text-emerald-700" },
  { id: "umum", label: "Umum / Mandiri", sub: "Tarif umum · bayar di Kasir", icon: Wallet, ikon: "bg-slate-100 text-slate-600" },
  { id: "bpjs-naker", label: "BPJS Ketenagakerjaan", sub: "Kecelakaan kerja / PAK", icon: HardHat, ikon: "bg-teal-50 text-teal-700" },
  { id: "asuransi", label: "Asuransi lain", sub: "Swasta / perusahaan", icon: ShieldCheck, ikon: "bg-sky-50 text-sky-700" },
];

export const optOf = (t: PenjaminType): PenjaminOpt => PENJAMIN_OPTS.find((o) => o.id === t) ?? PENJAMIN_OPTS[0];

// BPJS Ketenagakerjaan tak punya enum sendiri → dipetakan ke Asuransi (jaminan kerja) dgn nama eksplisit.
export const NONBPJS_TIPE: Record<Exclude<PenjaminType, "bpjs-jkn">, TipePenjamin> = {
  umum: "Umum", "bpjs-naker": "Asuransi", asuransi: "Asuransi",
};

export const NAKER_NAMA = "BPJS Ketenagakerjaan";

/** Label penjamin kunjungan (teks bebas dari DTO/mock) → jenis pilihan UI. */
export function typeOf(penjamin?: string | null): PenjaminType {
  if (!penjamin) return "bpjs-jkn";
  const p = penjamin.toLowerCase();
  if (p.includes("bpjs") || p.includes("jkn") || p.includes("pbi") || p.includes("kis")) {
    return p.includes("kerja") || p.includes("naker") ? "bpjs-naker" : "bpjs-jkn";
  }
  if (p.includes("umum") || p.includes("mandiri")) return "umum";
  if (p.includes("asuransi") || p.includes("swasta") || p.includes("polis")) return "asuransi";
  return "bpjs-jkn";
}

/** Label tampilan sesudah simpan (patch lokal) — tetap terbaca ulang benar oleh `typeOf`. */
export function savedLabel(t: Exclude<PenjaminType, "bpjs-jkn">, asuransiNama: string): string {
  if (t === "umum") return "Umum / Mandiri";
  if (t === "bpjs-naker") return NAKER_NAMA;
  const nama = asuransiNama.trim();
  return nama ? `Asuransi · ${nama}` : "Asuransi";
}

export const digitsOnly = (s: string) => s.replace(/\D/g, "");

/** "0001234567890" → "0001 2345 6789 0" (lebih mudah dicocokkan dengan kartu fisik). */
export const groupDigits = (s: string) => digitsOnly(s).replace(/(\d{4})(?=\d)/g, "$1 ");

/** No. Kartu JKN utuh (13 digit) — nomor tersimpan bisa termasker, yang begitu tak dibandingkan. */
export const isFullNoKartu = (s: string | undefined) => !!s && /^\d{13}$/.test(s.trim());

/** Nama untuk dicocokkan: huruf kecil, tanpa gelar/tanda baca, spasi tunggal. */
export const normName = (s: string) =>
  s.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
