// Konfigurasi + aturan murni tab Rencana Asuhan Terintegrasi (RAT).
//
// Acuan:
//  • STARKES KMK 1596/2024 PAP 1.1 — rencana asuhan disusun PPA ≤ 24 jam sejak pasien diterima
//    rawat inap, berdasar asesmen awal, dengan SASARAN TERUKUR agar bisa dievaluasi & direvisi.
//  • PAP 1.2 — DPJP sebagai ketua tim PPA mereviu & memverifikasi rencana SETIAP HARI.
//  • SDKI/SLKI/SIKI (PPNI) — luaran terukur dengan batas waktu ("setelah 3×24 jam …"),
//    intervensi dikelompokkan Observasi · Terapeutik · Edukasi · Kolaborasi.
//  • HL7 FHIR Goal — target + due (tanggal / durasi sejak mulai) + status capaian terpisah
//    dari status masalah.
// Warna: identitas PPA = titik kecil saja; status capaian slate→amber→emerald; merah hanya
// untuk prioritas tinggi & sasaran lewat batas. Tanpa ungu/indigo.

import type { LucideIcon } from "lucide-react";
import { Stethoscope, HeartPulse, Pill, Apple, Activity, UserCog, PenLine } from "lucide-react";
import type { CarePlanMasalahDTO, MasalahInput, GoalInput } from "@/lib/api/carePlan/carePlan";
import type {
  CarePlanGoalDTO,
  PpaDTO, GoalStatusDTO, MasalahStatusDTO, SumberDTO, FaseDTO, PrioritasDTO,
} from "@/lib/schemas/carePlan/carePlan";

export type {
  CarePlanMasalahDTO, CarePlanGoalDTO, MasalahInput, GoalInput,
  PpaDTO, GoalStatusDTO, MasalahStatusDTO, SumberDTO, FaseDTO, PrioritasDTO,
};

const JAM = 3_600_000;

// ── PPA (Profesional Pemberi Asuhan) — pemilik sasaran ─────────────────────────
export interface PpaDef { value: PpaDTO; label: string; icon: LucideIcon; dot: string }
export const PPA_DEFS: PpaDef[] = [
  { value: "DPJP",         label: "DPJP",         icon: Stethoscope, dot: "bg-sky-600" },
  { value: "Perawat",      label: "Perawat",      icon: HeartPulse,  dot: "bg-teal-500" },
  { value: "Apoteker",     label: "Apoteker",     icon: Pill,        dot: "bg-emerald-500" },
  { value: "Dietisien",    label: "Dietisien",    icon: Apple,       dot: "bg-lime-600" },
  { value: "Fisioterapis", label: "Fisioterapis", icon: Activity,    dot: "bg-cyan-500" },
  { value: "Lainnya",      label: "PPA lain",     icon: UserCog,     dot: "bg-slate-400" },
];
export const ppaDef = (v: string): PpaDef => PPA_DEFS.find((p) => p.value === v) ?? PPA_DEFS[5];

/** PPA bawaan sasaran baru dari peran akun login. */
export function ppaDariPeran(roles: string[] | undefined): PpaDTO {
  const r = roles ?? [];
  if (r.includes("Dokter")) return "DPJP";
  if (r.includes("Perawat") || r.includes("Bidan")) return "Perawat";
  if (r.includes("Apoteker")) return "Apoteker";
  return "DPJP";
}

// ── Status capaian sasaran ─────────────────────────────────────────────────────
export const GOAL_STATUS_CFG: Record<GoalStatusDTO, { label: string; badge: string; dot: string }> = {
  Belum_Tercapai:    { label: "Belum tercapai",    badge: "bg-slate-100 text-slate-600",     dot: "bg-slate-400" },
  Tercapai_Sebagian: { label: "Tercapai sebagian", badge: "bg-amber-50 text-amber-800",      dot: "bg-amber-500" },
  Tercapai:          { label: "Tercapai",          badge: "bg-emerald-50 text-emerald-800",  dot: "bg-emerald-500" },
};
export const GOAL_STATUS_OPTS: GoalStatusDTO[] = ["Belum_Tercapai", "Tercapai_Sebagian", "Tercapai"];

// ── Status masalah ─────────────────────────────────────────────────────────────
export const MASALAH_STATUS_CFG: Record<MasalahStatusDTO, { label: string; badge: string; dot: string }> = {
  Aktif:    { label: "Aktif",    badge: "bg-sky-50 text-sky-800",         dot: "bg-sky-500" },
  Teratasi: { label: "Teratasi", badge: "bg-emerald-50 text-emerald-800", dot: "bg-emerald-500" },
  Batal:    { label: "Dibatalkan", badge: "bg-slate-100 text-slate-500",  dot: "bg-slate-400" },
};

// ── Sumber masalah (anti-redundan: tautan ke Diagnosa / Asuhan Keperawatan) ─────
export const SUMBER_CFG: Record<SumberDTO, { label: string; icon: LucideIcon }> = {
  Diagnosa:    { label: "Diagnosa medis",       icon: Stethoscope },
  Keperawatan: { label: "Diagnosa keperawatan", icon: HeartPulse },
  Manual:      { label: "Ditulis langsung",     icon: PenLine },
};

// ── Fase & prioritas (atribut opsional) ────────────────────────────────────────
export const FASE_CFG: Record<FaseDTO, { label: string }> = {
  Admisi:        { label: "Awal / akut" },
  Perawatan:     { label: "Perawatan" },
  Pre_Discharge: { label: "Persiapan pulang" },
};
export const FASE_OPTS: FaseDTO[] = ["Admisi", "Perawatan", "Pre_Discharge"];

export const PRIORITAS_CFG: Record<PrioritasDTO, { label: string; dot: string; rank: number }> = {
  Tinggi: { label: "Tinggi", dot: "bg-red-500",   rank: 0 },
  Sedang: { label: "Sedang", dot: "bg-amber-500", rank: 1 },
  Rendah: { label: "Rendah", dot: "bg-slate-400", rank: 2 },
};
export const PRIORITAS_OPTS: PrioritasDTO[] = ["Tinggi", "Sedang", "Rendah"];

// ── Intervensi (SIKI: Observasi · Terapeutik · Edukasi · Kolaborasi) ────────────
// Disimpan di kolom string[] yang sudah ada sebagai "Kategori: teks" — tanpa migrasi.
export const KATEGORI_INTERVENSI = ["Observasi", "Terapeutik", "Edukasi", "Kolaborasi"] as const;
export type KategoriIntervensi = (typeof KATEGORI_INTERVENSI)[number] | "Lainnya";
export interface Intervensi { kategori: KategoriIntervensi; teks: string }

const RE_INTERVENSI = /^(Observasi|Terapeutik|Edukasi|Kolaborasi)\s*:\s*([\s\S]*)$/;
export function parseIntervensi(s: string): Intervensi {
  const m = RE_INTERVENSI.exec(s.trim());
  return m ? { kategori: m[1] as KategoriIntervensi, teks: m[2].trim() } : { kategori: "Lainnya", teks: s.trim() };
}
export function formatIntervensi(i: Intervensi): string {
  const t = i.teks.trim();
  return i.kategori === "Lainnya" ? t : `${i.kategori}: ${t}`;
}

// ── Batas waktu sasaran ────────────────────────────────────────────────────────
export const BATAS_CEPAT = ["1×24 jam", "2×24 jam", "3×24 jam", "5×24 jam", "7×24 jam", "Sebelum pulang"];

/** Durasi (ms) dari teks batas waktu: "3×24 jam", "3x24 jam", "6 jam", "5 hari". null = tak terhitung. */
export function durasiBatas(teks: string): number | null {
  const t = teks.trim().toLowerCase();
  let m = /^(\d+)\s*[×x*]\s*24\s*jam$/.exec(t);
  if (m) return Number(m[1]) * 24 * JAM;
  m = /^(\d+)\s*jam$/.exec(t);
  if (m) return Number(m[1]) * JAM;
  m = /^(\d+)\s*hari$/.exec(t);
  if (m) return Number(m[1]) * 24 * JAM;
  return null;
}

export type JatuhTempo = "lewat" | "segera" | "berjalan";
/** Jatuh tempo sasaran = waktu dicatat + durasi batas. Sasaran tercapai tidak dinilai. */
export function jatuhTempo(g: CarePlanGoalDTO, now: number): { at: number; keadaan: JatuhTempo } | null {
  if (g.status === "Tercapai") return null;
  const d = durasiBatas(g.targetWaktu);
  const mulai = new Date(g.waktu).getTime();
  if (d === null || Number.isNaN(mulai)) return null;
  const at = mulai + d;
  const keadaan: JatuhTempo = now > at ? "lewat" : at - now <= 12 * JAM ? "segera" : "berjalan";
  return { at, keadaan };
}

// ── Verifikasi DPJP harian ─────────────────────────────────────────────────────
export type KeadaanVerifikasi = "terverifikasi" | "kedaluwarsa" | "diubah" | "belum";

/** Keadaan verifikasi masalah AKTIF (null = masalah tidak aktif → tak perlu verifikasi). */
export function keadaanVerifikasi(m: CarePlanMasalahDTO, now: number): KeadaanVerifikasi | null {
  if (m.status !== "Aktif") return null;
  if (!m.verified || !m.verifiedAt) return "belum";
  const v = new Date(m.verifiedAt).getTime();
  // Toleransi 2 dtk: goal awal dibuat dalam transaksi yang sama.
  if (m.goals.some((g) => new Date(g.updatedAt).getTime() > v + 2000)) return "diubah";
  if (now - v > 24 * JAM) return "kedaluwarsa";
  return "terverifikasi";
}
export const perluVerifikasi = (m: CarePlanMasalahDTO, now: number) => {
  const k = keadaanVerifikasi(m, now);
  return k !== null && k !== "terverifikasi";
};

// ── Ringkasan & kepatuhan 24 jam ────────────────────────────────────────────────
export function ringkasan(list: CarePlanMasalahDTO[], now: number) {
  let sasaran = 0, tercapai = 0, sebagian = 0, lewat = 0;
  for (const m of list) {
    if (m.status === "Batal") continue;
    for (const g of m.goals) {
      sasaran++;
      if (g.status === "Tercapai") tercapai++;
      else if (g.status === "Tercapai_Sebagian") sebagian++;
      if (m.status === "Aktif" && jatuhTempo(g, now)?.keadaan === "lewat") lewat++;
    }
  }
  return {
    aktif: list.filter((m) => m.status === "Aktif").length,
    sasaran, tercapai, sebagian, lewat,
    verifikasi: list.filter((m) => perluVerifikasi(m, now)).length,
  };
}

export type Kepatuhan24 =
  | { keadaan: "tepat"; disusunAt: number }
  | { keadaan: "terlambat"; disusunAt: number }
  | { keadaan: "berjalan"; sisaJam: number }
  | { keadaan: "lewat" };

/** Rencana pertama disusun ≤ 24 jam sejak pasien diterima (PAP 1.1). null = waktu masuk tak terbaca. */
export function kepatuhan24(admitIso: string, list: CarePlanMasalahDTO[], now: number): Kepatuhan24 | null {
  const masuk = new Date(admitIso).getTime();
  if (Number.isNaN(masuk)) return null;
  const batas = masuk + 24 * JAM;
  const awal = list.reduce<number | null>((min, m) => {
    const t = new Date(m.tanggalInput).getTime();
    return Number.isNaN(t) ? min : min === null ? t : Math.min(min, t);
  }, null);
  if (awal !== null) return { keadaan: awal <= batas ? "tepat" : "terlambat", disusunAt: awal };
  return now <= batas ? { keadaan: "berjalan", sisaJam: Math.max(0, Math.ceil((batas - now) / JAM)) } : { keadaan: "lewat" };
}

/** Urutan tampil: aktif dulu (prioritas Tinggi→Rendah), lalu teratasi, lalu batal; stabil per waktu input. */
export function urutkanMasalah(list: CarePlanMasalahDTO[]): CarePlanMasalahDTO[] {
  const rankStatus: Record<MasalahStatusDTO, number> = { Aktif: 0, Teratasi: 1, Batal: 2 };
  return [...list].sort((a, b) =>
    rankStatus[a.status] - rankStatus[b.status]
    || (a.prioritas ? PRIORITAS_CFG[a.prioritas].rank : 3) - (b.prioritas ? PRIORITAS_CFG[b.prioritas].rank : 3)
    || a.tanggalInput.localeCompare(b.tanggalInput));
}

// ── Factory lokal (pasien demo non-UUID: state efemeral, tak persist) ───────────
export function localGoal(input: GoalInput, pencatat: string): CarePlanGoalDTO {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    ppa: input.ppa,
    target: input.target.trim(),
    indikator: input.indikator?.trim() ?? "",
    targetWaktu: input.targetWaktu?.trim() ?? "",
    intervensi: (input.intervensi ?? []).map((x) => x.trim()).filter(Boolean),
    status: input.status ?? "Belum_Tercapai",
    evaluasi: input.evaluasi?.trim() ?? "",
    waktu: input.waktu ?? now,
    pencatat,
    updatedAt: now,
  };
}
export function localMasalah(input: MasalahInput, pencatat: string): CarePlanMasalahDTO {
  return {
    id: crypto.randomUUID(),
    masalah: input.masalah.trim(),
    sumber: input.sumber ?? "Manual",
    refKode: input.refKode?.trim() ?? "",
    fase: input.fase ?? "",
    prioritas: input.prioritas ?? "",
    status: input.status ?? "Aktif",
    goals: (input.goals ?? []).map((g) => localGoal(g, pencatat)),
    tanggalInput: input.tanggalInput ?? new Date().toISOString(),
    pencatat,
    verified: false,
    verifiedBy: "",
    verifiedAt: "",
  };
}
