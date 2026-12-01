/**
 * Beranda Billing — agregasi murni + format + definisi menu untuk landing /ehis-billing.
 *
 * DATA NYATA (tanpa mock): angka & daftar diturunkan dari proyeksi billing + pembayaran + shift
 * yang di-fetch di `BerandaBillingPage`, lalu diagregasi oleh fungsi murni di sini (menerima
 * input, tidak membaca store):
 *   - `getBillingStats(input)`      — 5 angka ringkasan (pendapatan · tertunggak · penjamin · hari ini · shift)
 *   - `getPasienSiapBayar(rows)`    — kunjungan bersisa, urut sisa terbesar
 *   - `komposisiMetode(summary)`    — porsi pendapatan hari ini per metode bayar
 *
 * Panel klaim = feed aktivitas E-Klaim (belum ada backend → keadaan kosong, tipe disiapkan).
 */

import { Banknote, PiggyBank, Receipt, ShieldCheck, type LucideIcon } from "lucide-react";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { METODE_ORDER, type MetodeBayar } from "@/components/billing/invoice/invoiceShared";
import { localYmd } from "@/lib/time/localTime";
import type { PaymentSummaryDTO } from "@/lib/api/billing/invoice";
import type { PenjaminTipeRow, TagihanRow } from "@/lib/billing/tagihanBoardMock";

// ── Format ───────────────────────────────────────────────

const RP = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const RP_RINGKAS = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Rupiah penuh: "Rp 1.250.000" (nol tetap "Rp 0", bukan tanda pisah). */
export function rp(n: number): string {
  return RP.format(n);
}

/** Rupiah ringkas untuk angka besar: "Rp 12,4 jt"; di bawah sejuta tetap penuh. */
export function rpRingkas(n: number): string {
  return Math.abs(n) < 1_000_000 ? RP.format(n) : RP_RINGKAS.format(n);
}

const JAM = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });
const TGL_JAM = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Jam bila hari yang sama ("14.05"), selain itu tanggal + jam ("29 Nov 14.05"). */
export function fmtWaktu(iso: string, sekarang: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return localYmd(d) === localYmd(sekarang) ? JAM.format(d) : TGL_JAM.format(d);
}

export function fmtJamSaja(d: Date): string {
  return JAM.format(d);
}

/** Inisial nama (maks 2 huruf) untuk avatar. */
export function inisial(nama: string): string {
  const kata = nama.replace(/[^\p{L}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (kata.length === 0) return "?";
  return (kata[0][0] + (kata.length > 1 ? kata[kata.length - 1][0] : "")).toUpperCase();
}

// ── Ringkasan ────────────────────────────────────────────

/** Sisa tagihan baris (proyeksi) = total − dibayar, tak negatif. */
function rowSisa(r: TagihanRow): number {
  return Math.max(0, r.total - r.dibayar);
}

export interface BillingStats {
  tagihanHariIni: { count: number; total: number };
  outstanding: { count: number; total: number };
  klaimPending: { count: number; total: number };
  pendapatanHariIni: { count: number; total: number; refund: number };
  shiftAktif: { count: number; counters: number };
}

/** Input agregasi dari sumber NYATA (di-fetch di page). */
export interface BillingStatsInput {
  rows: TagihanRow[];
  summary: PaymentSummaryDTO | null;
  openShifts: { counter: string }[];
}

export function getBillingStats(input: BillingStatsInput): BillingStats {
  // Catatan: "hari ini" = tanggal UTC, selaras dengan filter server `created_at::date` di
  // ringkasan pembayaran (lihat TECH_DEBT — zona RS belum dipakai di kedua sisi).
  const today = new Date().toISOString().slice(0, 10);
  const todayRows = input.rows.filter((r) => r.tanggalISO.startsWith(today));
  // Tertunggak = ada sisa & bukan Draft (belum ada charge).
  const outstandingRows = input.rows.filter((r) => rowSisa(r) > 0 && r.status !== "Draft");
  // Tagihan penjamin = tertunggak milik penjamin (bukan Umum) → menunggu klaim/settle.
  const klaimPendingRows = outstandingRows.filter((r) => r.penjamin.tipe !== "umum");
  const s = input.summary;

  return {
    tagihanHariIni: { count: todayRows.length, total: todayRows.reduce((a, r) => a + r.total, 0) },
    outstanding: { count: outstandingRows.length, total: outstandingRows.reduce((a, r) => a + rowSisa(r), 0) },
    klaimPending: { count: klaimPendingRows.length, total: klaimPendingRows.reduce((a, r) => a + rowSisa(r), 0) },
    pendapatanHariIni: s
      ? { count: s.totalTransaksi, total: s.totalMasuk - s.totalRefund, refund: s.totalRefund }
      : { count: 0, total: 0, refund: 0 },
    shiftAktif: {
      count: input.openShifts.length,
      counters: new Set(input.openShifts.map((x) => x.counter)).size,
    },
  };
}

// ── Siap dibayar ─────────────────────────────────────────

export interface PasienSiapBayarEntry {
  row: TagihanRow;
  sisaNominal: number;
}

/** Kunjungan bertagihan yang belum lunas (tanpa Draft), urut sisa terbesar dulu. */
export function getPasienSiapBayar(rows: TagihanRow[]): PasienSiapBayarEntry[] {
  return rows
    .filter((r) => rowSisa(r) > 0 && r.status !== "Draft")
    .map((r) => ({ row: r, sisaNominal: rowSisa(r) }))
    .sort((a, b) => b.sisaNominal - a.sisaNominal);
}

export type SaringPenjamin = "semua" | "umum" | "penjamin";

export function cocokPenjamin(tipe: PenjaminTipeRow, saring: SaringPenjamin): boolean {
  if (saring === "semua") return true;
  return saring === "umum" ? tipe === "umum" : tipe !== "umum";
}

export const PENJAMIN_TIPE_CFG: Record<PenjaminTipeRow, { label: string; tone: BadgeTone }> = {
  bpjs: { label: "BPJS", tone: "emerald" },
  asuransi: { label: "Asuransi", tone: "sky" },
  jamkesda: { label: "Jamkesda", tone: "amber" },
  umum: { label: "Umum", tone: "slate" },
};

// ── Komposisi metode bayar ───────────────────────────────

export interface PotonganMetode {
  metode: MetodeBayar;
  nominal: number;
  /** Persen dari total masuk (0–100, dibulatkan 1 desimal). */
  persen: number;
}

/** Porsi pemasukan hari ini per metode (hanya metode bernominal), urutan baku metode. */
export function komposisiMetode(s: PaymentSummaryDTO | null): PotonganMetode[] {
  if (!s) return [];
  const total = METODE_ORDER.reduce((a, m) => a + Math.max(0, s.byMetode[m] ?? 0), 0);
  if (total <= 0) return [];
  return METODE_ORDER.filter((m) => (s.byMetode[m] ?? 0) > 0).map((m) => ({
    metode: m,
    nominal: s.byMetode[m],
    persen: Math.round((s.byMetode[m] / total) * 1000) / 10,
  }));
}

// ── Klaim (feed aktivitas E-Klaim) ───────────────────────
//
// Belum ada backend E-Klaim → panel menerima `entries` (prop) dan saat ini selalu kosong.

export type KlaimActivityKind = "Submitted" | "Approved" | "Rejected" | "Paid";

export interface KlaimActivityEntry {
  id: string;
  invoiceNo: string;
  pasienNama: string;
  pasienRM: string;
  penjamin: string;
  penjaminTipe: "bpjs" | "asuransi" | "jamkesda";
  nominal: number;
  kind: KlaimActivityKind;
  /** Waktu kejadian (ISO). */
  waktuISO: string;
  actor: string;
}

export const KLAIM_KIND_CFG: Record<KlaimActivityKind, { label: string; tone: BadgeTone }> = {
  Submitted: { label: "Dikirim", tone: "sky" },
  Approved: { label: "Disetujui", tone: "emerald" },
  Rejected: { label: "Ditolak", tone: "rose" },
  Paid: { label: "Dibayar", tone: "teal" },
};

// ── Menu ─────────────────────────────────────────────────

export interface MenuItemBilling {
  label: string;
  ket: string;
  href: string;
  icon: LucideIcon;
  /** Izin minimal halaman tujuan (sama dengan guard server). */
  izin: { resource: string; action: string };
}

export const MENU_BILLING: { grup: string; item: MenuItemBilling[] }[] = [
  {
    grup: "Transaksi",
    item: [
      {
        label: "Tagihan",
        ket: "Worklist tagihan kunjungan — rincian, penyesuaian, refund",
        href: "/ehis-billing/tagihan",
        icon: Receipt,
        izin: { resource: "billing.invoice", action: "read" },
      },
      {
        label: "Kasir",
        ket: "Quick bayar, shift, setoran kas",
        href: "/ehis-billing/pembayaran",
        icon: Banknote,
        izin: { resource: "billing.kasir", action: "read" },
      },
      {
        label: "Deposit awal",
        ket: "Deposit admisi rawat inap",
        href: "/ehis-billing/pembayaran?tab=deposit",
        icon: PiggyBank,
        izin: { resource: "billing.kasir", action: "read" },
      },
    ],
  },
  {
    grup: "Klaim",
    item: [
      {
        label: "E-Klaim",
        ket: "Klaim BPJS, asuransi, dan Jamkesda",
        href: "/ehis-eklaim",
        icon: ShieldCheck,
        izin: { resource: "billing.klaim", action: "read" },
      },
    ],
  },
];

/** Halaman yang belum dibangun — ditampilkan sebagai teks, bukan tautan. */
export const MENU_SEGERA = ["Laporan pendapatan", "Aging piutang", "Jasa pelayanan dokter", "Rekap klaim"] as const;

/** Deep-link Kasir: Quick Bayar dengan tagihan kunjungan terpilih. */
export function hrefBayar(kunjunganId: string): string {
  return `/ehis-billing/pembayaran?tab=quick&invoice=${encodeURIComponent(kunjunganId)}`;
}

export function hrefTagihan(kunjunganId: string): string {
  return `/ehis-billing/tagihan/kunjungan/${encodeURIComponent(kunjunganId)}`;
}
