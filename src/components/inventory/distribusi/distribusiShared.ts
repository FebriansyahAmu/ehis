/**
 * Distribusi (amprahan) — permintaan barang unit/depo (peminta = lokasi TUJUAN) ke gudang/depo
 * pemberi (SUMBER). Status, tautan, pencarian, ringkasan, dan saran jumlah dari kebijakan stok
 * peminta (fungsi murni, tanpa store).
 *
 * Istilah sengaja "unit peminta" & "diminta dari", bukan "dari/ke": di bon amprahan kata "dari"
 * lazim berarti unit peminta, kebalikan arah barang — keduanya dihindari agar tak tertukar.
 */

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { DistribusiDTO } from "@/lib/schemas/inventory/distribusi";
import type { InvStockRowDTO } from "@/lib/api/inventory/stock";
import { angka } from "../beranda/berandaShared";
import type { DocStatus } from "../pengiriman/pengirimanShared";

// ── Tautan ───────────────────────────────────────────────

export const HREF_DAFTAR = "/ehis-inventory/distribusi";
export const HREF_BARU = "/ehis-inventory/distribusi/baru";

/** Daftar distribusi, opsional langsung membuka detail permintaan. */
export const hrefDaftar = (dok?: string) => (dok ? `${HREF_DAFTAR}?dok=${encodeURIComponent(dok)}` : HREF_DAFTAR);

/** Form permintaan baru berisi salinan permintaan lain (rute & barang). */
export const hrefSalin = (id: string) => `${HREF_BARU}?salin=${encodeURIComponent(id)}`;

// ── Status ───────────────────────────────────────────────

export const STATUS_DST: Record<DocStatus, { label: string; tone: BadgeTone }> = {
  Draft: { label: "Diajukan", tone: "amber" },
  Diproses: { label: "Diproses", tone: "sky" },
  Selesai: { label: "Selesai", tone: "emerald" },
  Dibatalkan: { label: "Dibatalkan", tone: "rose" },
};

// ── Pencarian & ringkasan ────────────────────────────────

const berisi = (teks: string | null | undefined, t: string) => !!teks && teks.toLowerCase().includes(t);

export function cocokDistribusi(d: DistribusiDTO, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return (
    berisi(d.noDokumen, t) ||
    berisi(d.toLocationNama, t) ||
    berisi(d.fromLocationNama, t) ||
    berisi(d.pemohon, t) ||
    berisi(d.petugas, t) ||
    d.lines.some((l) => berisi(l.nama, t) || berisi(l.kode, t))
  );
}

/** Jumlah jenis barang & total unit diminta / dikeluarkan. */
export function ringkasMinta(lines: readonly { qtyMinta: number; qtyKeluar: number }[]) {
  return {
    baris: lines.length,
    minta: lines.reduce((n, l) => n + l.qtyMinta, 0),
    keluar: lines.reduce((n, l) => n + l.qtyKeluar, 0),
  };
}

/** "hari ini" / "kemarin" / "N hari lalu" untuk umur permintaan (tanggal kalender). */
export function labelUmur(hari: number): string {
  if (hari <= 0) return "hari ini";
  if (hari === 1) return "kemarin";
  return `${angka(hari)} hari lalu`;
}

// ── Saran jumlah dari kebijakan stok unit peminta ────────

/** Stok peminta sudah pada / di bawah titik pesan ulang (ROP diatur). */
export const perluPesan = (r: Pick<InvStockRowDTO, "qty" | "reorderPoint">) => r.reorderPoint > 0 && r.qty <= r.reorderPoint;

/**
 * Saran jumlah diminta = isi sampai batas maksimum peminta, dibatasi stok tersedia di sumber.
 * null = maksimum belum diatur (tidak ada dasar saran); 0 = sudah penuh / sumber kosong.
 */
export function saranMinta(peminta: Pick<InvStockRowDTO, "qty" | "max"> | undefined, tersediaSumber: number): number | null {
  if (!peminta || peminta.max <= 0) return null;
  return Math.max(0, Math.min(peminta.max - peminta.qty, tersediaSumber));
}
