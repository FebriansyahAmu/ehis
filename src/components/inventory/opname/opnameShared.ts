/**
 * Stok Opname — status, ringkasan hitung per sesi, saringan, dan draf hitungan (fungsi murni).
 * Alur server: Mulai = snapshot saldo lokasi (qtySistem, qtyFisik null, status Counting) → simpan
 * hitungan (Counting ↔ Review otomatis: Review bila semua baris terisi) → Posting = movement OPNAME
 * per selisih (qtyFisik − qtySistem) → Posted; atau Batalkan (sebelum posting) → Dibatalkan.
 */

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { OpnameDTO } from "@/lib/api/inventory/opname";

export type OpnameStatus = OpnameDTO["status"];
type Baris = OpnameDTO["lines"][number];

export const STATUS_OPNAME: Record<OpnameStatus, { label: string; tone: BadgeTone; ket: string }> = {
  Draft: { label: "Draf", tone: "slate", ket: "Belum mulai dihitung" },
  Counting: { label: "Sedang dihitung", tone: "amber", ket: "Masih ada barang belum dihitung" },
  Review: { label: "Siap diposting", tone: "sky", ket: "Semua barang terhitung, belum diposting" },
  Posted: { label: "Diposting", tone: "emerald", ket: "Selisih sudah ditulis ke ledger" },
  Dibatalkan: { label: "Dibatalkan", tone: "rose", ket: "Tidak diposting — arsip saja" },
};

export const bisaDiubah = (s: OpnameStatus) => s === "Draft" || s === "Counting" || s === "Review";

export type SaringSesi = "semua" | "berjalan" | "Review" | "Posted" | "Dibatalkan";

export function cocokSesi(s: OpnameStatus, saring: SaringSesi): boolean {
  if (saring === "semua") return true;
  if (saring === "berjalan") return s === "Draft" || s === "Counting";
  return s === saring;
}

/** Nilai input → angka atau null (kosong = belum dihitung). */
export const angkaAtauNull = (raw: string | undefined): number | null => (raw === undefined || raw === "" ? null : Number(raw));

export interface RingkasHitung {
  total: number;
  terhitung: number;
  selisih: number;
  naik: number;
  turun: number;
}

/** Ringkasan hitung. `nilai` (opsional) = input yang sedang diedit (line id → teks) menimpa qtyFisik. */
export function ringkasHitung(lines: readonly Baris[], nilai?: Record<string, string>): RingkasHitung {
  let terhitung = 0, selisih = 0, naik = 0, turun = 0;
  for (const l of lines) {
    const fisik = nilai ? angkaAtauNull(nilai[l.id]) : l.qtyFisik;
    if (fisik === null) continue;
    terhitung++;
    const d = fisik - l.qtySistem;
    if (d > 0) {
      selisih++;
      naik += d;
    } else if (d < 0) {
      selisih++;
      turun += -d;
    }
  }
  return { total: lines.length, terhitung, selisih, naik, turun };
}

export type SaringBaris = "semua" | "belum" | "selisih" | "sesuai";

export function kategoriBaris(fisik: number | null, sistem: number): Exclude<SaringBaris, "semua"> {
  if (fisik === null) return "belum";
  return fisik === sistem ? "sesuai" : "selisih";
}

export function fmtSelisih(d: number): string {
  const n = Math.abs(d).toLocaleString("id-ID");
  return d > 0 ? `+${n}` : d < 0 ? `−${n}` : "0";
}

// ── Draf hitungan di sessionStorage (kenyamanan per penampil; sumber kebenaran tetap server) ──

export interface DrafHitung {
  nilai: Record<string, string>;
  alasan: Record<string, string>;
  waktu: number;
}

const kunciDraf = (id: string) => `ehis:opname:draf:${id}`;

export function bacaDraf(id: string): DrafHitung | null {
  try {
    const raw = sessionStorage.getItem(kunciDraf(id));
    if (!raw) return null;
    const d = JSON.parse(raw) as DrafHitung;
    return d && typeof d === "object" && d.nilai && d.alasan ? d : null;
  } catch {
    return null;
  }
}

export function tulisDraf(id: string, d: DrafHitung): void {
  try {
    sessionStorage.setItem(kunciDraf(id), JSON.stringify(d));
  } catch {
    /* penyimpanan diblokir / penuh — abaikan */
  }
}

export function hapusDraf(id: string): void {
  try {
    sessionStorage.removeItem(kunciDraf(id));
  } catch {
    /* abaikan */
  }
}

export const hrefSesi = (id: string) => `/ehis-inventory/opname/${encodeURIComponent(id)}`;
