// Modul murni landing IGD: bentuk item tampilan dari kunjungan DB, konfigurasi level triase,
// urutan prioritas, dan ringkasan angka. Tanpa React — mudah diuji & dipakai ulang.
//
// Ambang yang dipakai:
//  · RESPON_MENIT = 5 — waktu tanggap pelayanan dokter di gawat darurat ≤ 5 menit sejak pasien
//    datang (SPM RS, Kepmenkes 129/2008). Order yang menunggu lebih lama disorot.
//  · LAMA_TINGGAL_JAM = 6 — penanda kunjungan yang sudah lama di IGD (perlu keputusan disposisi).

import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";
import type { BedAllocationDTO } from "@/lib/api/bedAllocation";
import type { LocationNode } from "@/components/master/ruangan/ruanganShared";
import { localYmd } from "@/lib/time/localTime";

export type TriaseKode = "P1" | "P2" | "P3" | "P4";
/** Tahap kunjungan IGD: order belum diterima · sedang ditangani · selesai. */
export type TahapIgd = "Order" | "Dilayani" | "Selesai";

export const RESPON_MENIT = 5;
export const LAMA_TINGGAL_JAM = 6;

export interface IgdItem {
  id: string;
  noKunjungan: string;
  noRM: string;
  nama: string;
  gender: "L" | "P";
  umur: number | null;
  triase: TriaseKode | null;
  tahap: TahapIgd;
  keluhan: string;
  dpjpId: string | null;
  dokter: string | null;
  ruanganId: string | null;
  ruangan: string | null;
  bed: string | null;
  penjamin: string;
  waktuIso: string;
  jam: string;
  selesaiIso: string | null;
  version: number;
}

const TRIASE_BY_INT: Record<number, TriaseKode> = { 1: "P1", 2: "P2", 3: "P3", 4: "P4" };

function umurDari(dob: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const n = new Date();
  let u = n.getFullYear() - d.getFullYear();
  const m = n.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && n.getDate() < d.getDate())) u--;
  return u >= 0 ? u : null;
}

export function fmtJam(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function tahapDari(status: string): TahapIgd {
  if (status === "Registered" || status === "Queued") return "Order";
  if (status === "InService") return "Dilayani";
  return "Selesai";
}

export interface Lookup {
  dokter: ReadonlyMap<string, string>;
  ruangan: ReadonlyMap<string, string>;
  /** kunjunganId → kode bed yang ditempati. */
  bed: ReadonlyMap<string, string>;
}

export function toItem(k: KunjunganListItemDTO, l: Lookup): IgdItem {
  return {
    id: k.id,
    noKunjungan: k.noKunjungan,
    noRM: k.pasien.noRm,
    nama: k.pasien.nama,
    gender: k.pasien.gender,
    umur: umurDari(k.pasien.tanggalLahir),
    triase: k.triaseLevel ? TRIASE_BY_INT[k.triaseLevel] ?? null : null,
    tahap: tahapDari(k.status),
    keluhan: k.keluhan?.trim() ?? "",
    dpjpId: k.dpjpId,
    dokter: (k.dpjpId && l.dokter.get(k.dpjpId)) || null,
    ruanganId: k.ruanganId,
    ruangan: (k.ruanganId && l.ruangan.get(k.ruanganId)) || null,
    bed: l.bed.get(k.id) ?? null,
    penjamin: k.penjaminTipe,
    waktuIso: k.waktuKunjungan,
    jam: fmtJam(k.waktuKunjungan),
    selesaiIso: k.selesaiAt,
    version: k.version,
  };
}

// ── Level triase ──────────────────────────────────────────────────────────────
// Warna kategori triase = konvensi klinis (merah/kuning/hijau/hitam) — dipakai sebagai TITIK +
// LABEL, bukan blok warna penuh, agar halaman tetap tenang. Hanya P1 yang memakai sorotan kuat.

export type KunciTriase = TriaseKode | "Belum";

export const TRIASE_CFG: Record<KunciTriase, {
  label: string;
  warna: string;
  arti: string;
  badge: string;
  dot: string;
  bar: string;
}> = {
  P1: { label: "P1", warna: "Merah", arti: "Gawat darurat · mengancam jiwa", badge: "bg-rose-100 text-rose-800 ring-1 ring-rose-300 ring-inset", dot: "bg-rose-600", bar: "bg-rose-500" },
  P2: { label: "P2", warna: "Kuning", arti: "Gawat · segera ditangani", badge: "bg-amber-100 text-amber-900 ring-1 ring-amber-300 ring-inset", dot: "bg-amber-500", bar: "bg-amber-400" },
  P3: { label: "P3", warna: "Hijau", arti: "Tidak gawat darurat", badge: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 ring-inset", dot: "bg-emerald-600", bar: "bg-emerald-500" },
  P4: { label: "P4", warna: "Hitam", arti: "Harapan hidup sangat kecil / meninggal", badge: "bg-slate-800 text-white", dot: "bg-slate-800", bar: "bg-slate-700" },
  Belum: { label: "Belum ditriase", warna: "", arti: "Perlu dinilai segera", badge: "border border-dashed border-slate-400 bg-white text-slate-700", dot: "border border-slate-500 bg-white", bar: "bg-slate-300" },
};

export const URUTAN_TRIASE: KunciTriase[] = ["P1", "P2", "P3", "P4", "Belum"];

/** Peringkat prioritas: P1 → belum ditriase (perlu dinilai) → P2 → P3 → P4. */
export function peringkat(t: TriaseKode | null): number {
  return t === "P1" ? 0 : t === null ? 1 : t === "P2" ? 2 : t === "P3" ? 3 : 4;
}

export const kunciTriase = (t: TriaseKode | null): KunciTriase => t ?? "Belum";

export function menitSejak(iso: string, now: number): number {
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : Math.max(0, Math.floor((now - t) / 60_000));
}

export function fmtDurasi(menit: number): string {
  if (menit < 1) return "< 1 mnt";
  if (menit < 60) return `${menit} mnt`;
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  return m ? `${j} j ${m} mnt` : `${j} jam`;
}

export function inisial(nama: string): string {
  const k = nama.trim().split(/\s+/).filter(Boolean);
  return ((k[0]?.[0] ?? "") + (k.length > 1 ? k[k.length - 1][0] : "")).toUpperCase() || "?";
}

export function hitungTriase(items: readonly IgdItem[]): Record<KunciTriase, number> {
  const r: Record<KunciTriase, number> = { P1: 0, P2: 0, P3: 0, P4: 0, Belum: 0 };
  for (const it of items) r[kunciTriase(it.triase)]++;
  return r;
}

// ── Okupansi bed IGD ──────────────────────────────────────────────────────────

export interface Okupansi {
  total: number;
  tersedia: number;
  terisi: number;
  nonaktif: number;
}

export function hitungOkupansi(rooms: readonly LocationNode[], dipakai: ReadonlySet<string>): Okupansi {
  const o: Okupansi = { total: 0, tersedia: 0, terisi: 0, nonaktif: 0 };
  for (const r of rooms) for (const b of r.beds) {
    o.total++;
    if (b.status !== "active") o.nonaktif++;
    else if (dipakai.has(b.id)) o.terisi++;
    else o.tersedia++;
  }
  return o;
}

/** Peta kunjunganId → kode bed, dari alokasi aktif. */
export function petaBed(rooms: readonly LocationNode[], alokasi: readonly BedAllocationDTO[]): Map<string, string> {
  const kode = new Map(rooms.flatMap((r) => r.beds.map((b) => [b.id, b.kode] as const)));
  const m = new Map<string, string>();
  for (const a of alokasi) { const k = kode.get(a.bedId); if (k) m.set(a.kunjunganId, k); }
  return m;
}

// ── Ringkasan landing ─────────────────────────────────────────────────────────

export interface Ringkasan {
  /** Pasien di IGD saat ini = order belum diterima + sedang ditangani. */
  diIgd: number;
  triase: Record<KunciTriase, number>;
  order: number;
  orderBelumTriase: number;
  orderLewatRespon: number;
  dilayani: number;
  dilayaniLama: number;
  selesaiHariIni: number;
}

export function hitungRingkasan(items: readonly IgdItem[], now: number): Ringkasan {
  const aktif = items.filter((it) => it.tahap !== "Selesai");
  const order = aktif.filter((it) => it.tahap === "Order");
  const dilayani = aktif.filter((it) => it.tahap === "Dilayani");
  const hariIni = localYmd(new Date(now));
  return {
    diIgd: aktif.length,
    triase: hitungTriase(aktif),
    order: order.length,
    orderBelumTriase: order.filter((it) => it.triase === null).length,
    orderLewatRespon: order.filter((it) => menitSejak(it.waktuIso, now) >= RESPON_MENIT).length,
    dilayani: dilayani.length,
    dilayaniLama: dilayani.filter((it) => menitSejak(it.waktuIso, now) >= LAMA_TINGGAL_JAM * 60).length,
    selesaiHariIni: items.filter((it) => it.tahap === "Selesai" && it.selesaiIso && localYmd(it.selesaiIso) === hariIni).length,
  };
}

export const PENJAMIN_LABEL: Record<string, string> = {
  BPJS_Non_PBI: "BPJS",
  BPJS_PBI: "BPJS PBI",
  Umum: "Umum",
  Asuransi: "Asuransi",
  Jamkesda: "Jamkesda",
};
