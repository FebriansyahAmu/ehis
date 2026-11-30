/**
 * Pengiriman (Penerimaan dari rekanan + Transfer antar lokasi) — status dokumen, saringan,
 * ringkasan baris, tautan, dan pengurai tanggal ketik (fungsi murni, tanpa store).
 *
 * Tanggal di sini = TANGGAL KALENDER ("YYYY-MM-DD"), bukan instan: dihitung dari bilangan
 * tahun/bulan/hari lewat Date.UTC, tanpa `new Date("YYYY-MM-DD")` lokal yang bisa bergeser zona.
 */

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { GoodsReceiptDTO } from "@/lib/schemas/inventory/receipt";
import type { StockTransferDTO } from "@/lib/schemas/inventory/transfer";
import { localYmd } from "@/lib/time/localTime";

// ── Jenis dokumen & tautan ───────────────────────────────

export type JenisDok = "penerimaan" | "transfer";
export const isJenisDok = (v: unknown): v is JenisDok => v === "penerimaan" || v === "transfer";

export const HREF_DAFTAR = "/ehis-inventory/pengiriman";
export const HREF_BARU: Record<JenisDok, string> = {
  penerimaan: "/ehis-inventory/pengiriman/penerimaan/baru",
  transfer: "/ehis-inventory/pengiriman/transfer/baru",
};

/** Daftar pada tab jenis, opsional langsung membuka detail dokumen. */
export function hrefDaftar(jenis: JenisDok, dok?: string): string {
  const p = new URLSearchParams({ tab: jenis });
  if (dok) p.set("dok", dok);
  return `${HREF_DAFTAR}?${p.toString()}`;
}

// ── Status dokumen ───────────────────────────────────────

export type DocStatus = GoodsReceiptDTO["status"];

export const STATUS_DOK: Record<DocStatus, { label: string; tone: BadgeTone }> = {
  Draft: { label: "Draf", tone: "amber" },
  Diproses: { label: "Diproses", tone: "sky" },
  Selesai: { label: "Diposting", tone: "emerald" },
  Dibatalkan: { label: "Dibatalkan", tone: "rose" },
};

/** Masih bisa diposting / dibatalkan. */
export const masihDraf = (s: DocStatus) => s === "Draft" || s === "Diproses";

export type SaringStatus = "semua" | "menunggu" | "Selesai" | "Dibatalkan";

export function cocokStatus(s: DocStatus, saring: SaringStatus): boolean {
  if (saring === "semua") return true;
  if (saring === "menunggu") return masihDraf(s);
  return s === saring;
}

// ── Pencarian & ringkasan ────────────────────────────────

const berisi = (teks: string | null | undefined, t: string) => !!teks && teks.toLowerCase().includes(t);

export function cocokPenerimaan(r: GoodsReceiptDTO, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return (
    berisi(r.noDokumen, t) ||
    berisi(r.vendorNama, t) ||
    berisi(r.toLocationNama, t) ||
    berisi(r.noSuratJalan, t) ||
    berisi(r.noPo, t) ||
    r.lines.some((l) => berisi(l.nama, t) || berisi(l.kode, t) || berisi(l.batchNo, t))
  );
}

export function cocokTransfer(d: StockTransferDTO, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return (
    berisi(d.noDokumen, t) ||
    berisi(d.fromLocationNama, t) ||
    berisi(d.toLocationNama, t) ||
    berisi(d.petugas, t) ||
    d.lines.some((l) => berisi(l.nama, t) || berisi(l.kode, t))
  );
}

/** Jumlah jenis barang (baris) & total unit. */
export function ringkasBaris(lines: readonly { qty: number }[]): { baris: number; unit: number } {
  return { baris: lines.length, unit: lines.reduce((n, l) => n + l.qty, 0) };
}

export const nilaiPenerimaan = (r: Pick<GoodsReceiptDTO, "lines">) => r.lines.reduce((n, l) => n + l.qty * l.hargaBeli, 0);

// ── Tanggal kalender (isian ketik) ───────────────────────

export const hariIniYmd = () => localYmd(new Date());

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const hariDalamBulan = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const keUtc = (ymd: string) => Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));

/** Selisih hari kalender a − b ("YYYY-MM-DD"). */
export const selisihHari = (a: string, b: string) => Math.round((keUtc(a) - keUtc(b)) / 86_400_000);

/** "YYYY-MM-DD" ± n hari kalender. */
export function geserHari(ymd: string, n: number): string {
  const d = new Date(keUtc(ymd) + n * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** "YYYY-MM-DD" → "DD/MM/YYYY" untuk isian. */
export const keIsian = (ymd: string) => (ymd ? `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}` : "");

export type HasilTanggal = { ok: true; ymd: string; bulanSaja: boolean } | { ok: false; pesan: string };

/**
 * Urai tanggal ketik. Diterima: 30/06/2027 · 30-06-27 · 30062027 · 2027-06-30; bila `bolehBulan`
 * juga bulan + tahun (06/2027 · 06/27 · 062027 · 0627) yang dibaca sebagai HARI TERAKHIR bulan itu
 * (konvensi "EXP 06/2027" di kemasan obat). null = isian kosong.
 */
export function uraiTanggal(teks: string, bolehBulan: boolean): HasilTanggal | null {
  const s = teks.trim();
  if (!s) return null;
  const contoh = bolehBulan ? "contoh 30/06/2027 atau 06/2027" : "contoh 30/06/2027";
  const gagal = (pesan = `Format tanggal tidak dikenali — ${contoh}`): HasilTanggal => ({ ok: false, pesan });

  let d: number | null = null;
  let m: number;
  let y: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const bagian = s.split(/[\s/.\-]+/).filter(Boolean);
  if (iso) {
    [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else if (bagian.length === 1 && /^\d+$/.test(s)) {
    if (s.length === 8) [d, m, y] = [Number(s.slice(0, 2)), Number(s.slice(2, 4)), Number(s.slice(4))];
    else if (s.length === 6 && bolehBulan && s.slice(2, 4) === "20") [m, y] = [Number(s.slice(0, 2)), Number(s.slice(2))];
    else if (s.length === 6) [d, m, y] = [Number(s.slice(0, 2)), Number(s.slice(2, 4)), Number(s.slice(4))];
    else if (s.length === 4 && bolehBulan) [m, y] = [Number(s.slice(0, 2)), Number(s.slice(2))];
    else return gagal();
  } else if (bagian.length === 3 && bagian.every((b) => /^\d+$/.test(b))) {
    [d, m, y] = bagian.map(Number);
  } else if (bagian.length === 2 && bolehBulan && bagian.every((b) => /^\d+$/.test(b))) {
    [m, y] = bagian.map(Number);
  } else {
    return gagal();
  }

  if (y < 100) y += 2000;
  if (y < 2000 || y > 2100) return gagal(`Tahun di luar rentang — ${contoh}`);
  if (m < 1 || m > 12) return gagal(`Bulan harus 01–12 — ${contoh}`);
  const akhir = hariDalamBulan(y, m);
  const bulanSaja = d === null;
  const hari = d ?? akhir;
  if (hari < 1 || hari > akhir) return gagal(`Bulan itu hanya sampai tanggal ${akhir}`);
  return { ok: true, ymd: `${y}-${pad(m)}-${pad(hari)}`, bulanSaja };
}

/** Sisa waktu sampai ED dalam bahasa sehari-hari ("7 bulan lagi", "lewat 3 hari"). */
export function labelSisaED(ymd: string, hariIni: string): string {
  const n = selisihHari(ymd, hariIni);
  if (n < 0) return `sudah lewat ${-n} hari`;
  if (n === 0) return "kedaluwarsa hari ini";
  if (n < 60) return `${n} hari lagi`;
  return `± ${Math.round(n / 30)} bulan lagi`;
}
