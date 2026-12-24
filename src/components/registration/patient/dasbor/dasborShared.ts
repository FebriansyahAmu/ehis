// Helper bersama dasbor pasien (/ehis-registration/pasien/[id]).

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { KunjunganFase, KunjunganRecord, PatientMaster, TipePenjamin } from "@/lib/data";

/** id pasien/kunjungan DB = UUID; data demo = "RM-…" / "kj-…" (tanpa API). */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type TabDasbor = "riwayat" | "jadwal" | "tagihan" | "jaminan";

/** id elemen tab pasien di bilah atas — panel isi dasbor merujuknya (aria-labelledby). */
export const idTabPasien = (pasienId: string) => `tab-pasien-${pasienId}`;

export const PENJAMIN_TAMPIL: Record<TipePenjamin, { label: string; tone: BadgeTone }> = {
  BPJS_Non_PBI: { label: "BPJS Non-PBI", tone: "emerald" },
  BPJS_PBI: { label: "BPJS PBI", tone: "teal" },
  Umum: { label: "Umum / Mandiri", tone: "slate" },
  Asuransi: { label: "Asuransi", tone: "sky" },
  Jamkesda: { label: "Jamkesda", tone: "amber" },
};

/** Dua huruf awal nama inti (tanpa sapaan TN./NY./AN./BY.). */
export function inisial(nama: string): string {
  const kata = nama.replace(/^(TN|NY|AN|BY)\.\s*/i, "").split(/[\s-]+/).filter(Boolean);
  return (kata.slice(0, 2).map((k) => k[0]).join("") || "?").toUpperCase();
}

export const nadaGender = (g: PatientMaster["gender"]) => (g === "P" ? "bg-rose-50 text-rose-800" : "bg-sky-50 text-sky-800");

/** Kunjungan aktif terbaru (status kasar "Aktif" = Registered/Queued/InService). */
export const kunjunganAktif = (p: PatientMaster): KunjunganRecord | undefined =>
  p.riwayatKunjungan.find((k) => k.status === "Aktif");

const MENUNGGU: readonly (KunjunganFase | undefined)[] = ["BelumDiterima", "BelumCheckin"];
const NADA_STATUS: Record<KunjunganRecord["status"], BadgeTone> = {
  Aktif: "emerald",
  Selesai: "sky",
  Dibatalkan: "slate",
  Booking: "teal",
};

export function nadaKunjungan({ status, fase }: Pick<KunjunganRecord, "status" | "fase">): BadgeTone {
  if (fase === "TidakDatang") return "slate";
  return MENUNGGU.includes(fase) ? "amber" : NADA_STATUS[status];
}

/** JKN = penjamin BPJS (label adapter "BPJS Non-PBI"/"BPJS PBI"). */
export const isJkn = (penjamin?: string) => /bpjs|jkn/i.test(penjamin ?? "");

export const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2026-03-12" → "12 Mar 2026" (tanggal kalender, tanpa zona). Format lain apa adanya. */
export function fmtTanggal(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd);
  return m ? `${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]}` : ymd || "—";
}

/** Selisih hari kalender (b − a) untuk "YYYY-MM-DD" — aritmetika UTC, aman lintas bulan. */
export function selisihHari(a: string, b: string): number {
  const ke = (s: string) => {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ke(b) - ke(a)) / 86_400_000);
}
