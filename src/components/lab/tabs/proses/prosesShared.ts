import { angkaHasil } from "@/lib/lab/angkaHasil";
import { hitungDelta, type Delta } from "@/lib/lab/deltaCheck";
import type { NilaiSebelumnya } from "@/lib/lab/trenHasil";
import { flagHasil } from "@/lib/lab/aturanHasil";
import type { HasilItem } from "../../labShared";

// ── Penerimaan ──────────────────────────────────────────────────────────────

export type PenandaIdentitas = "nama" | "tglLahir" | "noRm";

/** SKP 1: minimal 2 penanda — nama WAJIB + tanggal lahir atau No. RM. */
export function identitasCukup(cek: Record<PenandaIdentitas, boolean>): boolean {
  return cek.nama && (cek.tglLahir || cek.noRm);
}

export const KRITERIA_TOLAK: { k: string; d: string }[] = [
  { k: "Hemolisis", d: "Serum/plasma merah karena eritrosit pecah" },
  { k: "Lipemia", d: "Serum keruh putih seperti susu" },
  { k: "Bekuan", d: "Sampel antikoagulan membeku" },
  { k: "Volume kurang", d: "Tidak cukup untuk semua pemeriksaan" },
  { k: "Salah tabung", d: "Jenis tabung/antikoagulan tidak sesuai" },
  { k: "Label tidak sesuai", d: "Rusak, tak terbaca, atau tak cocok dengan permintaan" },
];

// ── Entry hasil ─────────────────────────────────────────────────────────────

export const terisi = (h: HasilItem): boolean => !!h.nilai?.trim();

export interface RingkasHasil {
  total: number;
  terisi: number;
  kosong: number;
  abnormal: number;
  kritis: number;
}

export function ringkasHasil(hasil: readonly HasilItem[]): RingkasHasil {
  const r: RingkasHasil = { total: hasil.length, terisi: 0, kosong: 0, abnormal: 0, kritis: 0 };
  for (const h of hasil) {
    if (!terisi(h)) { r.kosong++; continue; }
    r.terisi++;
    const f = flagHasil(h.nilai, h);
    if (f === "C") r.kritis++;
    else if (f === "H" || f === "L") r.abnormal++;
  }
  return r;
}

export function deltaDari(h: HasilItem, sebelum: NilaiSebelumnya | undefined): Delta | null {
  const kini = angkaHasil(h.nilai);
  const lalu = angkaHasil(sebelum?.nilai);
  return kini === null || lalu === null ? null : hitungDelta(kini, lalu, h.nama, h.satuan);
}
