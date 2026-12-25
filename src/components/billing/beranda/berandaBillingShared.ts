import { Banknote, PiggyBank, Receipt, ShieldCheck, type LucideIcon } from "lucide-react";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { METODE_ORDER, type MetodeBayar } from "@/components/billing/invoice/invoiceShared";
import { rp, rpRingkas } from "@/lib/billing/rupiah";
import { localYmd } from "@/lib/time/localTime";
import type { PaymentSummaryDTO } from "@/lib/api/billing/invoice";
import type { RingkasanTagihanDTO } from "@/lib/api/billing/cariTagihan";
import type { TagihanBeranda } from "./tagihanBeranda";

// ── Format ───────────────────────────────────────────────

export { rp, rpRingkas };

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

export interface AngkaUbin {
  jumlah: string;
  nilai: string;
  ada: boolean;
}

export interface BillingStats {
  hariIni: AngkaUbin;
  tertunggak: AngkaUbin;
  penjamin: AngkaUbin;
  pendapatanHariIni: { count: number; total: number; refund: number };
  shiftAktif: { count: number; counters: number };
}

export interface BillingStatsInput {
  tagihan: TagihanBeranda | null;
  summary: PaymentSummaryDTO | null;
  openShifts: { counter: string }[];
}

const ANGKA = new Intl.NumberFormat("id-ID");

export const setidaknya = (teks: string, terpotong: boolean): string => (terpotong ? `${teks}+` : teks);

function angkaUbin(ringkasan: RingkasanTagihanDTO | undefined, bidang: "total" | "sisa"): AngkaUbin {
  const { semua, terpotong } = ringkasan ?? { semua: { jumlah: 0, total: 0, sisa: 0 }, terpotong: false };
  return {
    jumlah: setidaknya(ANGKA.format(semua.jumlah), terpotong),
    nilai: setidaknya(rpRingkas(semua[bidang]), terpotong),
    ada: semua.jumlah > 0,
  };
}

export function getBillingStats({ tagihan, summary: s, openShifts }: BillingStatsInput): BillingStats {
  return {
    hariIni: angkaUbin(tagihan?.hariIni, "total"),
    tertunggak: angkaUbin(tagihan?.umum, "sisa"),
    penjamin: angkaUbin(tagihan?.penjamin, "sisa"),
    pendapatanHariIni: s
      ? { count: s.totalTransaksi, total: s.totalMasuk - s.totalRefund, refund: s.totalRefund }
      : { count: 0, total: 0, refund: 0 },
    shiftAktif: {
      count: openShifts.length,
      counters: new Set(openShifts.map((x) => x.counter)).size,
    },
  };
}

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
        izin: { resource: "eklaim.view", action: "read" },
      },
    ],
  },
];

/** Halaman yang belum dibangun — ditampilkan sebagai teks, bukan tautan. */
export const MENU_SEGERA = ["Laporan pendapatan", "Aging piutang", "Jasa pelayanan dokter", "Rekap klaim"] as const;
