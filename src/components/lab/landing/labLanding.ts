// Model tampilan landing Laboratorium (murni, tanpa React): tahap order lab, waktu layanan (TAT)
// terhadap target, ringkasan ubin, dan urutan worklist. Sumber = DTO worklist `GET /lab/orders?aktif=1`
// (dipetakan lewat mapDbLabOrder agar landing & halaman detail berbagi vokabuler yang sama).
//
// Alur status di server: Menunggu → Diterima → (entry hasil) Divalidasi → (validasi SpPK) Selesai.
// TAT (ISO 15189 §7.4 · SPM waktu tunggu hasil lab): order dibuat → hasil dirilis (validasi). Order
// yang masih berjalan dibandingkan dengan jam sekarang → "dekat target" (≥ 80%) / "lewat".

import {
  mapDbLabOrder, TAT_TARGET,
  type LabOrder, type LabStatus, type PrioritasLab, type UnitAsalLab,
} from "../labShared";
import type { LabOrderWorklistDTO } from "@/lib/schemas/lab/labOrder";

export type TahapLab = "belum" | "hasil" | "validasi" | "selesai" | "ditolak";

export const TAHAP: Record<TahapLab, { label: string; aksi: string; badge: string; dot: string }> = {
  belum: { label: "Belum diterima", aksi: "Terima", badge: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  hasil: { label: "Entry hasil", aksi: "Entry hasil", badge: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500" },
  validasi: { label: "Menunggu validasi", aksi: "Validasi", badge: "bg-teal-50 text-teal-800 ring-teal-200", dot: "bg-teal-500" },
  selesai: { label: "Hasil dirilis", aksi: "Lihat hasil", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
  ditolak: { label: "Sampel ditolak", aksi: "Lihat", badge: "bg-rose-50 text-rose-800 ring-rose-200", dot: "bg-rose-500" },
};

/** Urutan langkah kerja (penanda kemajuan di kartu). `ditolak` = di luar alur. */
export const LANGKAH = ["Diterima", "Hasil", "Validasi", "Rilis"] as const;

/** Jumlah langkah yang SUDAH dilalui (0–4). `ditolak` = -1 (di luar alur). */
export function langkahSelesai(t: TahapLab): number {
  return { belum: 0, hasil: 1, validasi: 2, selesai: 4, ditolak: -1 }[t];
}

export const UNIT_CFG: Record<UnitAsalLab, { singkat: string; dot: string }> = {
  IGD: { singkat: "IGD", dot: "bg-rose-500" },
  "Rawat Inap": { singkat: "RI", dot: "bg-emerald-500" },
  "Rawat Jalan": { singkat: "RJ", dot: "bg-sky-500" },
};

export const PRIORITAS_BADGE: Record<PrioritasLab, string> = {
  CITO: "bg-rose-600 text-white ring-rose-600",
  Segera: "bg-amber-100 text-amber-900 ring-amber-300",
  Rutin: "bg-slate-100 text-slate-600 ring-slate-200",
};

export interface LabItem extends LabOrder {
  tahap: TahapLab;
  /** epoch ms — order dibuat (masuk ke Laboratorium). */
  masukAt: number;
  /** epoch ms — entry hasil terakhir (null = belum ada hasil). */
  hasilAt: number | null;
  /** epoch ms — hasil divalidasi & dirilis. */
  rilisAt: number | null;
  targetMenit: number;
  /** Parameter ber-nilai kritis pada hasil terbaru. */
  kritis: number;
  /** Notifikasi nilai kritis ke dokter pengirim yang belum dikonfirmasi. */
  kritisBelum: number;
  analisHasil: string | null;
  validatorHasil: string | null;
  /** Teks ringkas untuk pencarian (nama · RM · no. order · tes · dokter). */
  cari: string;
}

function tahapDari(status: LabStatus): TahapLab {
  switch (status) {
    case "Menunggu": return "belum";
    case "Divalidasi": return "validasi";
    case "Selesai": return "selesai";
    case "Ditolak": return "ditolak";
    default: return "hasil"; // Diterima (+ status sampel lama)
  }
}

const ms = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
};

export function targetMenit(prioritas: PrioritasLab, unit: UnitAsalLab): number {
  return prioritas === "CITO" ? TAT_TARGET.CITO : TAT_TARGET[unit];
}

export function toLabItem(dto: LabOrderWorklistDTO): LabItem {
  const o = mapDbLabOrder(dto);
  const h = dto.hasil;
  return {
    ...o,
    tahap: tahapDari(o.status),
    masukAt: ms(dto.createdAt) ?? 0,
    hasilAt: ms(h?.at),
    rilisAt: ms(h?.validatedAt),
    targetMenit: targetMenit(o.prioritas, o.unitAsal),
    kritis: h?.kritis ?? 0,
    kritisBelum: h?.kritisBelumKonfirmasi ?? 0,
    analisHasil: h?.analis ?? null,
    validatorHasil: h?.validator ?? null,
    cari: [o.namaPasien, o.noRM, o.noOrder, o.dokter, ...o.items.map((i) => i.nama)].join(" ").toLowerCase(),
  };
}

// ── Waktu layanan ───────────────────────────────────────────────────────────

export type StatusTat = "aman" | "dekat" | "lewat";

export const berjalan = (it: LabItem): boolean => it.tahap !== "selesai" && it.tahap !== "ditolak";

/** Menit sejak order masuk sampai hasil dirilis (atau sampai sekarang bila masih berjalan). */
export function menitLayanan(it: LabItem, now: number): number | null {
  if (it.tahap === "ditolak" || !it.masukAt) return null;
  if (it.tahap === "selesai" && !it.rilisAt) return null; // data lama tanpa stempel rilis
  const akhir = it.rilisAt ?? now;
  return Math.max(0, Math.floor((akhir - it.masukAt) / 60_000));
}

export function statusTat(it: LabItem, now: number): StatusTat | null {
  const m = menitLayanan(it, now);
  if (m === null) return null;
  if (m > it.targetMenit) return "lewat";
  if (m >= Math.round(it.targetMenit * 0.8)) return "dekat";
  return "aman";
}

export function fmtMenit(m: number): string {
  if (m < 60) return `${m} mnt`;
  const j = Math.floor(m / 60);
  const s = m % 60;
  return s ? `${j} j ${s} mnt` : `${j} jam`;
}

function hariSama(a: number, b: number): boolean {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

// ── Ringkasan ubin ──────────────────────────────────────────────────────────

export interface RingkasanLab {
  belum: number;
  belumCito: number;
  hasil: number;
  hasilCito: number;
  validasi: number;
  validasiKritis: number;
  lewat: number;
  dekat: number;
  selesaiHariIni: number;
  /** % order dirilis hari ini yang ≤ target (null = belum ada). */
  tepatPct: number | null;
  medianMenit: number | null;
  /** Order dengan notifikasi nilai kritis yang belum dikonfirmasi ke dokter. */
  kritisBelum: number;
}

export function hitungRingkasan(items: readonly LabItem[], now: number): RingkasanLab {
  const r: RingkasanLab = {
    belum: 0, belumCito: 0, hasil: 0, hasilCito: 0, validasi: 0, validasiKritis: 0,
    lewat: 0, dekat: 0, selesaiHariIni: 0, tepatPct: null, medianMenit: null, kritisBelum: 0,
  };
  const durasi: number[] = [];
  let tepat = 0;
  for (const it of items) {
    const cito = it.prioritas === "CITO";
    if (it.tahap === "belum") { r.belum++; if (cito) r.belumCito++; }
    else if (it.tahap === "hasil") { r.hasil++; if (cito) r.hasilCito++; }
    else if (it.tahap === "validasi") { r.validasi++; if (it.kritis > 0) r.validasiKritis++; }
    else if (it.tahap === "selesai" && it.rilisAt && hariSama(it.rilisAt, now)) {
      r.selesaiHariIni++;
      const m = menitLayanan(it, now);
      if (m !== null) { durasi.push(m); if (m <= it.targetMenit) tepat++; }
    }
    if (it.kritisBelum > 0) r.kritisBelum++;
    if (berjalan(it)) {
      const s = statusTat(it, now);
      if (s === "lewat") r.lewat++;
      else if (s === "dekat") r.dekat++;
    }
  }
  if (durasi.length) {
    durasi.sort((a, b) => a - b);
    const t = Math.floor(durasi.length / 2);
    r.medianMenit = durasi.length % 2 ? durasi[t] : Math.round((durasi[t - 1] + durasi[t]) / 2);
    r.tepatPct = Math.round((tepat / durasi.length) * 100);
  }
  return r;
}

// ── Urutan worklist ─────────────────────────────────────────────────────────

const PRIO_PERINGKAT: Record<PrioritasLab, number> = { CITO: 0, Segera: 1, Rutin: 2 };

export type UrutLab = "prioritas" | "terlama" | "terbaru" | "nama";

export const URUT_LABEL: Record<UrutLab, string> = {
  prioritas: "Prioritas & terlama",
  terlama: "Terlama menunggu",
  terbaru: "Terbaru masuk",
  nama: "Nama A–Z",
};

/** Prioritas: berjalan dulu, lalu CITO → Segera → Rutin, nilai kritis didahulukan, lalu yang paling lama menunggu. */
export function urutkan(items: LabItem[], urut: UrutLab): LabItem[] {
  const salin = [...items];
  if (urut === "nama") return salin.sort((a, b) => a.namaPasien.localeCompare(b.namaPasien, "id"));
  if (urut === "terbaru") return salin.sort((a, b) => b.masukAt - a.masukAt);
  if (urut === "terlama") return salin.sort((a, b) => a.masukAt - b.masukAt);
  return salin.sort(
    (a, b) =>
      Number(!berjalan(a)) - Number(!berjalan(b)) ||
      PRIO_PERINGKAT[a.prioritas] - PRIO_PERINGKAT[b.prioritas] ||
      Number(b.kritis > 0) - Number(a.kritis > 0) ||
      (berjalan(a) ? a.masukAt - b.masukAt : (b.rilisAt ?? b.masukAt) - (a.rilisAt ?? a.masukAt)),
  );
}

export function fmtJam(t: number): string {
  return new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

export function fmtWaktuSingkat(t: number, now: number): string {
  return hariSama(t, now)
    ? fmtJam(t)
    : new Date(t).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
