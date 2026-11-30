/**
 * Daftar Barang — status stok, saringan, dan pengurutan (fungsi murni).
 * Format angka/rupiah/tanggal & label pergerakan dipakai ulang dari Beranda Inventory.
 */

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { InvStockRowDTO } from "@/lib/api/inventory/stock";
import type { StokStatus } from "@/lib/schemas/inventory/dashboard";

/** Status stok dari qty vs ROP/max — sama dengan aturan server (dashboardService.stokStatus). */
export function statusStok(r: { qty: number; max: number; reorderPoint: number }): StokStatus {
  if (r.qty <= 0) return "Habis";
  if (r.qty <= r.reorderPoint * 0.5) return "Kritis";
  if (r.qty <= r.reorderPoint) return "Rendah";
  if (r.max > 0 && r.qty >= r.max * 0.95) return "Berlebih";
  return "Aman";
}

export const STATUS_STOK: Record<StokStatus, { label: string; tone: BadgeTone; urut: number; ket: string }> = {
  Habis: { label: "Habis", tone: "rose", urut: 0, ket: "Stok 0" },
  Kritis: { label: "Kritis", tone: "amber", urut: 1, ket: "≤ 50% titik pesan ulang" },
  Rendah: { label: "Rendah", tone: "sky", urut: 2, ket: "≤ titik pesan ulang" },
  Aman: { label: "Aman", tone: "emerald", urut: 3, ket: "Di atas titik pesan ulang" },
  Berlebih: { label: "Berlebih", tone: "cyan", urut: 4, ket: "≥ 95% batas maksimum" },
};

export const URUTAN_STATUS: readonly StokStatus[] = ["Habis", "Kritis", "Rendah", "Aman", "Berlebih"];

const PERLU = new Set<StokStatus>(["Habis", "Kritis", "Rendah"]);
export const perluPesan = (s: StokStatus) => PERLU.has(s);

export type SaringJenis = "semua" | "Obat" | "BMHP";
export type SaringStatus = "semua" | "perlu" | StokStatus;

export function cocokStatus(s: StokStatus, saring: SaringStatus): boolean {
  if (saring === "semua") return true;
  if (saring === "perlu") return PERLU.has(s);
  return s === saring;
}

export function cocokCari(r: InvStockRowDTO, q: string): boolean {
  if (!q) return true;
  const t = q.toLowerCase();
  return r.nama.toLowerCase().includes(t) || r.kode.toLowerCase().includes(t) || r.kategori.toLowerCase().includes(t);
}

// ── Pengurutan ───────────────────────────────────────────

export type KolomUrut = "nama" | "qty" | "status" | "nilai";
export type ArahUrut = "ascending" | "descending";
export interface Urutan {
  kolom: KolomUrut;
  arah: ArahUrut;
}

export const LABEL_KOLOM: Record<KolomUrut, string> = { nama: "Barang", qty: "Stok", status: "Status", nilai: "Nilai" };

const KOLATOR = new Intl.Collator("id-ID", { numeric: true, sensitivity: "base" });

/** Urutan stabil (Array.prototype.toSorted) — baris setara mempertahankan urutan sebelumnya. */
export function urutkan(rows: InvStockRowDTO[], u: Urutan): InvStockRowDTO[] {
  const f = u.arah === "ascending" ? 1 : -1;
  const nilai = (r: InvStockRowDTO) => r.qty * r.hargaSatuan;
  return rows.toSorted((a, b) => {
    switch (u.kolom) {
      case "nama":
        return f * KOLATOR.compare(a.nama, b.nama);
      case "qty":
        return f * (a.qty - b.qty);
      case "status":
        return f * (STATUS_STOK[statusStok(a)].urut - STATUS_STOK[statusStok(b)].urut);
      case "nilai":
        return f * (nilai(a) - nilai(b));
    }
  });
}

/** Klik kolom yang sama membalik arah; kolom baru mulai dari naik (Status: paling parah dulu). */
export function urutBerikut(u: Urutan, kolom: KolomUrut): Urutan {
  if (u.kolom === kolom) return { kolom, arah: u.arah === "ascending" ? "descending" : "ascending" };
  return { kolom, arah: kolom === "nilai" ? "descending" : "ascending" };
}

/** Skala bilah stok: max bila diatur, selain itu 2× ROP (minimal qty sekarang). */
export function skalaBilah(r: { qty: number; max: number; reorderPoint: number }): number {
  return Math.max(r.max > 0 ? r.max : r.reorderPoint * 2, r.qty, 1);
}

export const kunciBaris = (r: Pick<InvStockRowDTO, "itemJenis" | "itemId">) => `${r.itemJenis}:${r.itemId}`;
