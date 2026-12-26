/**
 * Beranda Inventory — format, klasifikasi, dan definisi menu (fungsi murni, tanpa store).
 * Data dari GET /inventory/dashboard/overview (`InvBerandaDTO`); status stok & rentang kedaluwarsa
 * dihitung server (total di `kpi`), helper di sini hanya untuk tampilan per baris.
 */

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { adalahUuid } from "@/lib/core/uuid";
import { inventoryNav, type NavItem } from "@/lib/navigation";
import { localYmd } from "@/lib/time/localTime";
import type { InvMovementRow, StokStatus } from "@/lib/schemas/inventory/dashboard";

// ── Format ───────────────────────────────────────────────

const RP = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const RP_RINGKAS = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  notation: "compact",
  maximumFractionDigits: 1,
});
const ANGKA = new Intl.NumberFormat("id-ID");
const JAM = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });
const TGL_JAM = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const rp = (n: number) => RP.format(n);
/** Rupiah ringkas untuk angka besar ("Rp 12,4 jt"); di bawah sejuta tetap penuh. */
export const rpRingkas = (n: number) => (Math.abs(n) < 1_000_000 ? RP.format(n) : RP_RINGKAS.format(n));
export const angka = (n: number) => ANGKA.format(n);
export const fmtJamSaja = (d: Date) => JAM.format(d);

/** Jam bila hari yang sama ("14.05"), selain itu tanggal + jam ("29 Nov 14.05"). */
export function fmtWaktu(iso: string, sekarang: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return localYmd(d) === localYmd(sekarang) ? JAM.format(d) : TGL_JAM.format(d);
}

/** Tanggal kalender "YYYY-MM-DD" → "12 Jan 2027" (diformat sebagai UTC agar tak bergeser zona). */
export function fmtTanggal(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? ymd : TGL.format(d);
}

// ── Kedaluwarsa ──────────────────────────────────────────

/** Sisa hari kalender sampai ED (negatif = sudah lewat), dihitung dari tanggal LOKAL hari ini. */
export function sisaHari(expiryYmd: string, sekarang: Date): number {
  const utc = (ymd: string) => Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));
  return Math.round((utc(expiryYmd) - utc(localYmd(sekarang))) / 86_400_000);
}

export type RentangED = "lewat" | "d30" | "d90";

export function rentangED(sisa: number): RentangED {
  return sisa < 0 ? "lewat" : sisa <= 30 ? "d30" : "d90";
}

export const RENTANG_ED: Record<RentangED, { label: string; tone: BadgeTone }> = {
  lewat: { label: "Sudah lewat", tone: "rose" },
  d30: { label: "≤ 30 hari", tone: "amber" },
  d90: { label: "31–90 hari", tone: "slate" },
};

export function labelSisa(sisa: number): string {
  if (sisa < 0) return `lewat ${-sisa} hari`;
  if (sisa === 0) return "hari ini";
  return `${sisa} hari lagi`;
}

// ── Status stok ──────────────────────────────────────────

export type StatusReorder = Extract<StokStatus, "Habis" | "Kritis" | "Rendah">;

export const STATUS_REORDER: Record<StatusReorder, { label: string; tone: BadgeTone; ket: string }> = {
  Habis: { label: "Habis", tone: "rose", ket: "stok 0" },
  Kritis: { label: "Kritis", tone: "amber", ket: "≤ 50% titik pesan ulang" },
  Rendah: { label: "Rendah", tone: "sky", ket: "≤ titik pesan ulang" },
};

// ── Pergerakan ───────────────────────────────────────────

export const JENIS_GERAK: Record<InvMovementRow["jenis"], { label: string; tone: BadgeTone }> = {
  IN: { label: "Masuk", tone: "emerald" },
  OUT: { label: "Keluar", tone: "rose" },
  TRANSFER: { label: "Transfer", tone: "sky" },
  ADJUST: { label: "Penyesuaian", tone: "amber" },
  OPNAME: { label: "Opname", tone: "slate" },
};

const DOKUMEN: Record<string, string> = {
  GRN: "Penerimaan",
  TRF: "Transfer",
  DST: "Distribusi",
  OPN: "Stok opname",
  ADJ: "Penyesuaian",
  RESEP_DISPENSING: "Penyerahan resep",
  RESEP_RETUR: "Obat dikembalikan",
  PENGGANTIAN_OBAT: "Pengisian troli",
  PENARIKAN_TROLI: "Penarikan isi troli",
  MAR: "Pemberian obat",
  MAR_KOREKSI: "Koreksi pemberian obat",
  BMHP_ORDER: "BMHP pasien",
};

export function tulisDokumen({ refType, refNo }: Pick<InvMovementRow, "refType" | "refNo">): string | null {
  const jenis = refType ? (DOKUMEN[refType] ?? refType) : null;
  const nomor = refNo && !adalahUuid(refNo) ? refNo : null;
  return [jenis, nomor].filter(Boolean).join(" ") || null;
}

/** Jumlah bertanda untuk tampilan: masuk "+", keluar "−", transfer tanpa tanda, koreksi = delta. */
export function qtyBertanda(m: Pick<InvMovementRow, "jenis" | "qty">): string {
  const n = angka(Math.abs(m.qty));
  if (m.jenis === "IN") return `+${n}`;
  if (m.jenis === "OUT") return `−${n}`;
  if (m.jenis === "TRANSFER") return n;
  return m.qty < 0 ? `−${n}` : `+${n}`;
}

// ── Menu ─────────────────────────────────────────────────

const KET_MENU: Record<string, string> = {
  "/ehis-inventory/barang": "Stok per lokasi, batch, ROP, dan penyesuaian",
  "/ehis-inventory/opname": "Hitung fisik, posting selisih, berita acara",
  "/ehis-inventory/monitoring": "Peringatan reorder, kedaluwarsa, nilai per lokasi",
  "/ehis-inventory/pengiriman": "Penerimaan dari rekanan dan transfer antar lokasi",
  "/ehis-inventory/distribusi": "Amprahan barang ke unit layanan",
  "/ehis-inventory/rekanan": "Vendor dan PBF pemasok",
};

export type ItemMenu = NavItem & { ket: string };

/** Grup menu dari `inventoryNav` (sumber tunggal Sidebar) tanpa "Utama"; saring izin di komponen. */
export const MENU_INVENTORY: readonly { grup: string; item: readonly ItemMenu[] }[] = inventoryNav
  .filter((g) => g.label !== "Utama")
  .map((g) => ({ grup: g.label, item: g.items.map((it) => ({ ...it, ket: KET_MENU[it.href] ?? "" })) }));
