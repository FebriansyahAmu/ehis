/**
 * Monitoring Stok — klasifikasi, saringan, saran pesan, dan baris CSV (fungsi murni, tanpa store).
 * Data dari GET /inventory/dashboard/monitoring (`InvMonitoringDTO`): daftar pesan ulang & kedaluwarsa
 * LENGKAP (bukan potongan), jadi angka ringkasan per lingkup lokasi dihitung di klien dari daftarnya.
 * Format angka/rupiah/tanggal dipakai ulang dari Beranda Inventory.
 */

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { InvExpiringRow, InvStockAlertRow } from "@/lib/schemas/inventory/dashboard";
import { localYmd } from "@/lib/time/localTime";
import { STATUS_REORDER, sisaHari, type StatusReorder } from "../beranda/berandaShared";

// ── Tampilan (tab) & lingkup lokasi ──────────────────────

export type Tampil = "pesan" | "ed" | "nilai";
const TAMPIL: readonly string[] = ["pesan", "ed", "nilai"];
export const isTampil = (v: unknown): v is Tampil => typeof v === "string" && TAMPIL.includes(v);

/** Nilai lingkup lokasi "semua lokasi". */
export const SEMUA = "semua";

// ── Pesan ulang ──────────────────────────────────────────

export type SaringStatus = "semua" | StatusReorder;
export const URUTAN_STATUS: readonly StatusReorder[] = ["Habis", "Kritis", "Rendah"];
export { STATUS_REORDER };

/**
 * Saran pesan = isi sampai batas maksimum (kebijakan order-up-to). null bila maksimum belum diatur
 * atau tidak di atas stok — saran tidak ditebak dari ROP.
 */
export function saranPesan(r: Pick<InvStockAlertRow, "qty" | "max">): number | null {
  return r.max > r.qty ? r.max - Math.max(0, r.qty) : null;
}

export function cocokCari(r: { nama: string; kode: string }, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return r.nama.toLowerCase().includes(t) || r.kode.toLowerCase().includes(t);
}

// ── Kedaluwarsa (rentang sampai 120 hari) ────────────────

export type RentangED = "lewat" | "d30" | "d90" | "d120";
export const URUTAN_RENTANG: readonly RentangED[] = ["lewat", "d30", "d90", "d120"];

export const RENTANG_ED: Record<RentangED, { label: string; tone: BadgeTone; ket: string }> = {
  lewat: { label: "Sudah lewat", tone: "rose", ket: "Tarik dari rak" },
  d30: { label: "≤ 30 hari", tone: "amber", ket: "Keluarkan lebih dulu" },
  d90: { label: "31–90 hari", tone: "sky", ket: "Pantau pemakaian" },
  d120: { label: "91–120 hari", tone: "slate", ket: "Rencanakan pemakaian" },
};

export function rentangED(sisa: number): RentangED {
  return sisa < 0 ? "lewat" : sisa <= 30 ? "d30" : sisa <= 90 ? "d90" : "d120";
}

export interface BarisED extends InvExpiringRow {
  /** Sisa hari kalender sampai ED (negatif = lewat). */
  sisa: number;
  rentang: RentangED;
}

/** Tambah sisa hari & rentang; batch tanpa tanggal ED dilewati (urutan FEFO dari server dipertahankan). */
export function denganSisa(rows: readonly InvExpiringRow[], sekarang: Date): BarisED[] {
  const out: BarisED[] = [];
  for (const r of rows) {
    if (!r.expiryDate) continue;
    const sisa = sisaHari(r.expiryDate, sekarang);
    out.push({ ...r, sisa, rentang: rentangED(sisa) });
  }
  return out;
}

// ── Tautan & CSV ─────────────────────────────────────────

/** Daftar Barang di lokasi baris, kolom cari terisi kode barang. */
export function hrefBarang(locationId: string, kode: string): string {
  const p = new URLSearchParams({ lokasi: locationId });
  if (kode) p.set("cari", kode);
  return `/ehis-inventory/barang?${p.toString()}`;
}

export const namaBerkas = (awalan: string) => `${awalan}-${localYmd(new Date())}.csv`;

export function csvPesan(rows: readonly InvStockAlertRow[]): (string | number)[][] {
  return [
    ["Kode", "Barang", "Jenis", "Lokasi", "Stok", "ROP", "Maksimum", "Saran pesan", "Satuan", "Status"],
    ...rows.map((r) => [
      r.kode,
      r.nama,
      r.itemJenis,
      r.locationNama,
      r.qty,
      r.reorderPoint,
      r.max > 0 ? r.max : "",
      saranPesan(r) ?? "",
      r.satuan,
      r.status,
    ]),
  ];
}

export function csvED(rows: readonly BarisED[]): (string | number)[][] {
  return [
    ["Kode", "Barang", "Batch", "Lokasi", "Sisa stok", "Satuan", "Nilai (Rp)", "Kedaluwarsa", "Sisa hari", "Rentang"],
    ...rows.map((r) => [r.kode, r.nama, r.batchNo, r.locationNama, r.qty, r.satuan, r.nilai, r.expiryDate, r.sisa, RENTANG_ED[r.rentang].label]),
  ];
}
