// Model tampilan landing Farmasi (murni, tanpa React): tahap order resep, waktu layanan (TAT) terhadap
// target per unit, ringkasan ubin, dan urutan worklist. Sumber = DTO worklist `GET /farmasi/resep`
// (dipetakan lewat mapDbResepOrder agar halaman detail & landing berbagi vokabuler yang sama).
//
// TAT (SNARS PKPO 6 · indikator mutu RS): dihitung dari order dibuat → obat diserahkan (dispensing).
// Order yang masih berjalan dibandingkan dengan jam sekarang → "dekat target" (≥ 80%) / "lewat".

import {
  mapDbResepOrder, TAT_TARGET_UNIT,
  type FarmasiOrder, type PrioritasOrder, type UnitAsal,
} from "../farmasiShared";
import type { ResepOrderFarmasiDTO } from "@/lib/schemas/resep/resep";

export type TahapResep = "belum" | "telaah" | "siapkan" | "serahkan" | "selesai" | "kembali";

export const TAHAP: Record<TahapResep, { label: string; aksi: string; badge: string; dot: string }> = {
  belum: { label: "Belum diterima", aksi: "Terima", badge: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  telaah: { label: "Menunggu telaah", aksi: "Telaah", badge: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500" },
  siapkan: { label: "Siap dispensasi", aksi: "Dispensasi", badge: "bg-teal-50 text-teal-800 ring-teal-200", dot: "bg-teal-500" },
  serahkan: { label: "Siap diserahkan", aksi: "Serahkan", badge: "bg-teal-50 text-teal-800 ring-teal-200", dot: "bg-teal-600" },
  selesai: { label: "Diserahkan", aksi: "Lihat", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
  kembali: { label: "Dikembalikan", aksi: "Lihat", badge: "bg-rose-50 text-rose-800 ring-rose-200", dot: "bg-rose-500" },
};

/** Urutan langkah kerja (penanda kemajuan di kartu). `kembali` = di luar alur. */
export const LANGKAH = ["Diterima", "Ditelaah", "Disiapkan", "Diserahkan"] as const;

/** Jumlah langkah yang SUDAH dilalui (0–4). `kembali` = -1 (di luar alur). */
export function langkahSelesai(t: TahapResep): number {
  return { belum: 0, telaah: 1, siapkan: 2, serahkan: 3, selesai: 4, kembali: -1 }[t];
}

export const UNIT_CFG: Record<UnitAsal, { singkat: string; dot: string }> = {
  IGD: { singkat: "IGD", dot: "bg-rose-500" },
  "Rawat Inap": { singkat: "RI", dot: "bg-emerald-500" },
  "Rawat Jalan": { singkat: "RJ", dot: "bg-sky-500" },
};

export const PRIORITAS_BADGE: Record<PrioritasOrder, string> = {
  CITO: "bg-rose-600 text-white ring-rose-600",
  Segera: "bg-amber-100 text-amber-900 ring-amber-300",
  Rutin: "bg-slate-100 text-slate-600 ring-slate-200",
};

export interface ResepItem extends FarmasiOrder {
  tahap: TahapResep;
  /** epoch ms — order dibuat (resep masuk ke Farmasi). */
  masukAt: number;
  /** epoch ms — telaah terakhir (null = belum ditelaah). */
  telaahAt: number | null;
  /** epoch ms — obat diserahkan (dispensing). */
  serahAt: number | null;
  targetMenit: number;
  adaLasa: boolean;
  adaNarPsi: boolean;
  /** Teks ringkas untuk pencarian (nama · RM · no. order · obat · dokter). */
  cari: string;
}

function tahapDari(status: FarmasiOrder["status"]): TahapResep {
  switch (status) {
    case "Menunggu": return "belum";
    case "Diterima": return "telaah";
    case "Ditelaah": return "siapkan";
    case "Siap Diserahkan": return "serahkan";
    case "Selesai": return "selesai";
    default: return "kembali";
  }
}

const ms = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
};

export function toResepItem(dto: ResepOrderFarmasiDTO): ResepItem {
  const o = mapDbResepOrder(dto);
  const unit: UnitAsal = o.unit in TAT_TARGET_UNIT ? o.unit : "Rawat Jalan";
  return {
    ...o,
    unit,
    tahap: tahapDari(o.status),
    masukAt: ms(dto.createdAt) ?? 0,
    telaahAt: ms(dto.telaah?.createdAt),
    serahAt: ms(dto.dispensing?.createdAt),
    targetMenit: TAT_TARGET_UNIT[unit],
    adaLasa: o.items.some((i) => i.isLASA),
    adaNarPsi: o.items.some((i) => i.kategori !== "Reguler"),
    cari: [o.namaPasien, o.noRM, o.noOrder, o.dokterPeminta, ...o.items.map((i) => i.namaObat)].join(" ").toLowerCase(),
  };
}

// ── Waktu layanan ───────────────────────────────────────────────────────────

export type StatusTat = "aman" | "dekat" | "lewat";

/** Menit sejak order masuk sampai diserahkan (atau sampai sekarang bila masih berjalan). */
export function menitLayanan(it: ResepItem, now: number): number | null {
  if (it.tahap === "kembali" || !it.masukAt) return null;
  const akhir = it.serahAt ?? now;
  return Math.max(0, Math.floor((akhir - it.masukAt) / 60_000));
}

export function statusTat(it: ResepItem, now: number): StatusTat | null {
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

export const berjalan = (it: ResepItem): boolean => it.tahap !== "selesai" && it.tahap !== "kembali";

function hariSama(a: number, b: number): boolean {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

// ── Ringkasan ubin ──────────────────────────────────────────────────────────

export interface RingkasanResep {
  belum: number;
  belumCito: number;
  telaah: number;
  telaahHam: number;
  siapkan: number;
  lewat: number;
  dekat: number;
  selesaiHariIni: number;
  /** % order diserahkan hari ini yang ≤ target (null = belum ada). */
  tepatPct: number | null;
  medianMenit: number | null;
  kembaliHariIni: number;
}

export function hitungRingkasan(items: readonly ResepItem[], now: number): RingkasanResep {
  const r: RingkasanResep = {
    belum: 0, belumCito: 0, telaah: 0, telaahHam: 0, siapkan: 0, lewat: 0, dekat: 0,
    selesaiHariIni: 0, tepatPct: null, medianMenit: null, kembaliHariIni: 0,
  };
  const durasi: number[] = [];
  let tepat = 0;
  for (const it of items) {
    if (it.tahap === "belum") { r.belum++; if (it.prioritas === "CITO") r.belumCito++; }
    else if (it.tahap === "telaah") { r.telaah++; if (it.hasHAM) r.telaahHam++; }
    else if (it.tahap === "siapkan" || it.tahap === "serahkan") r.siapkan++;
    else if (it.tahap === "selesai" && it.serahAt && hariSama(it.serahAt, now)) {
      r.selesaiHariIni++;
      const m = menitLayanan(it, now);
      if (m !== null) { durasi.push(m); if (m <= it.targetMenit) tepat++; }
    } else if (it.tahap === "kembali" && hariSama(it.masukAt, now)) r.kembaliHariIni++;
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

const PRIO_PERINGKAT: Record<PrioritasOrder, number> = { CITO: 0, Segera: 1, Rutin: 2 };

export type UrutResep = "prioritas" | "terlama" | "terbaru" | "nama";

export const URUT_LABEL: Record<UrutResep, string> = {
  prioritas: "Prioritas & terlama",
  terlama: "Terlama menunggu",
  terbaru: "Terbaru masuk",
  nama: "Nama A–Z",
};

/** Prioritas: berjalan dulu, lalu CITO → Segera → Rutin, HAM didahulukan, lalu yang paling lama menunggu. */
export function urutkan(items: ResepItem[], urut: UrutResep): ResepItem[] {
  const salin = [...items];
  if (urut === "nama") return salin.sort((a, b) => a.namaPasien.localeCompare(b.namaPasien, "id"));
  if (urut === "terbaru") return salin.sort((a, b) => b.masukAt - a.masukAt);
  if (urut === "terlama") return salin.sort((a, b) => a.masukAt - b.masukAt);
  return salin.sort(
    (a, b) =>
      Number(!berjalan(a)) - Number(!berjalan(b)) ||
      PRIO_PERINGKAT[a.prioritas] - PRIO_PERINGKAT[b.prioritas] ||
      Number(b.hasHAM) - Number(a.hasHAM) ||
      (berjalan(a) ? a.masukAt - b.masukAt : b.masukAt - a.masukAt),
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
