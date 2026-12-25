// Model tampilan landing Radiologi (murni, tanpa React): tahap order, modalitas, waktu layanan (TAT)
// terhadap target, saringan, ringkasan ubin, dan urutan worklist. Sumber = DTO worklist
// `GET /rad/orders?aktif=1`.
//
// Alur status di server: Menunggu → Diterima → (akuisisi, opsional) Diperiksa → (laporan terbit) Selesai.
// Akuisisi opsional → order Diterima yang sudah punya draf ekspertise dianggap di tahap ekspertise.
// TAT = order dibuat → laporan dirilis; order berjalan dibandingkan dengan jam sekarang. Target memakai
// TAT_TARGET_MENIT yang sama dengan kepala halaman detail order.

import { namaPengirim } from "@/lib/order/namaPengirim";
import type { RadOrderWorklistDTO } from "@/lib/schemas/rad/radOrder";
import { TAT_TARGET_MENIT, type UnitAsalRad } from "../radShared";

// ── Kosakata ────────────────────────────────────────────────────────────────

export type TahapRad = "belum" | "periksa" | "ekspertise" | "selesai" | "ditolak";
export type PrioritasRad = "CITO" | "Segera" | "Rutin";

export const TAHAP: Record<TahapRad, { label: string; aksi: string; badge: string; dot: string }> = {
  belum: { label: "Belum diterima", aksi: "Terima", badge: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  periksa: { label: "Siap diperiksa", aksi: "Periksa", badge: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500" },
  ekspertise: { label: "Menunggu ekspertise", aksi: "Ekspertise", badge: "bg-teal-50 text-teal-800 ring-teal-200", dot: "bg-teal-600" },
  selesai: { label: "Laporan dirilis", aksi: "Lihat hasil", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
  ditolak: { label: "Ditolak", aksi: "Lihat", badge: "bg-rose-50 text-rose-800 ring-rose-200", dot: "bg-rose-500" },
};

/** Langkah kerja (penanda kemajuan di kartu). `ditolak` = di luar alur. */
export const LANGKAH = ["Diterima", "Diperiksa", "Ekspertise & rilis"] as const;

/** Jumlah langkah yang SUDAH dilalui (0–3). `ditolak` = -1. */
export function langkahSelesai(t: TahapRad): number {
  return { belum: 0, periksa: 1, ekspertise: 2, selesai: 3, ditolak: -1 }[t];
}

export const UNIT_CFG: Record<UnitAsalRad, { singkat: string; dot: string }> = {
  IGD: { singkat: "IGD", dot: "bg-rose-500" },
  "Rawat Inap": { singkat: "RI", dot: "bg-emerald-500" },
  "Rawat Jalan": { singkat: "RJ", dot: "bg-sky-500" },
};

export const PRIORITAS_BADGE: Record<PrioritasRad, string> = {
  CITO: "bg-rose-600 text-white ring-rose-600",
  Segera: "bg-amber-100 text-amber-900 ring-amber-300",
  Rutin: "bg-slate-100 text-slate-600 ring-slate-200",
};

const TARGET: Record<PrioritasRad, number> = {
  CITO: TAT_TARGET_MENIT.CITO,
  Segera: TAT_TARGET_MENIT.Semi_Cito,
  Rutin: TAT_TARGET_MENIT.Rutin,
};

/** Modalitas = method FHIR/DICOM pada item order. Urutan = urutan tampil di deret alat. */
const MODALITAS_LABEL: Record<string, string> = {
  XR: "X-Ray",
  US: "USG",
  CT: "CT Scan",
  MR: "MRI",
  MG: "Mammografi",
  RF: "Fluoroskopi",
  DXA: "Densitometri",
  NM: "Kedokteran nuklir",
};
const MODALITAS_URUT = Object.keys(MODALITAS_LABEL);
/** Kode untuk item tanpa modalitas yang dikenal (order manual lama). */
export const MODALITAS_LAIN = "LN";

export function kodeModalitas(m: string): string {
  const k = m.trim().toUpperCase();
  return k in MODALITAS_LABEL ? k : MODALITAS_LAIN;
}
export const labelModalitas = (kode: string): string => MODALITAS_LABEL[kode] ?? "Lainnya";

// ── Item ────────────────────────────────────────────────────────────────────

export interface PemeriksaanRad {
  id: string;
  nama: string;
  /** Kode modalitas yang sudah dinormalkan (XR/US/…/LN). */
  modalitas: string;
  region: string;
  acsn: string | null;
  persiapan: string | null;
}

export interface RadItem {
  id: string;
  noOrder: string;
  noRM: string;
  namaPasien: string;
  gender: "L" | "P";
  usia: number | null;
  unitAsal: UnitAsalRad;
  prioritas: PrioritasRad;
  dokter: string;
  klinis: string | null;
  items: PemeriksaanRad[];
  /** Modalitas unik pada order ini. */
  modalitas: string[];
  tahap: TahapRad;
  /** epoch ms — order dibuat. */
  masukAt: number;
  /** epoch ms — laporan diterbitkan & dirilis. */
  rilisAt: number | null;
  targetMenit: number;
  /** Ekspertise sudah ditulis tetapi belum diterbitkan. */
  draf: boolean;
  kritis: number;
  kritisBelum: number;
  radiolog: string | null;
  radiografer: string[];
  /** Teks ringkas untuk pencarian (nama · RM · no. order · pemeriksaan · ACSN · dokter). */
  cari: string;
}

const ms = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
};

function tahapDari(dto: RadOrderWorklistDTO): TahapRad {
  switch (dto.status) {
    case "Menunggu": return "belum";
    case "Diperiksa":
    case "Divalidasi": return "ekspertise";
    case "Selesai": return "selesai";
    case "Ditolak":
    case "Dibatalkan": return "ditolak";
    default: return dto.hasil || dto.akuisisi ? "ekspertise" : "periksa"; // Diterima
  }
}

/** Umur dari tanggal lahir (disimpan UTC tengah malam → bagian tanggal dibaca UTC). */
export function hitungUsia(tanggalLahir: string | null, now: number): number | null {
  const t = ms(tanggalLahir);
  if (t === null) return null;
  const lahir = new Date(t);
  const kini = new Date(now);
  let u = kini.getFullYear() - lahir.getUTCFullYear();
  const b = kini.getMonth() - lahir.getUTCMonth();
  if (b < 0 || (b === 0 && kini.getDate() < lahir.getUTCDate())) u--;
  return Math.max(0, u);
}

const jadiPrioritas = (p: string): PrioritasRad => (p === "CITO" || p === "Segera" ? p : "Rutin");
const jadiUnit = (u: string): UnitAsalRad => (u === "IGD" || u === "Rawat Inap" ? u : "Rawat Jalan");

export function toRadItem(dto: RadOrderWorklistDTO, now: number = Date.now()): RadItem {
  const items = dto.items.map((i) => ({
    id: i.id,
    nama: i.nama,
    modalitas: kodeModalitas(i.modalitas),
    region: i.region,
    acsn: i.acsn,
    persiapan: i.persiapan,
  }));
  const prioritas = jadiPrioritas(dto.prioritas);
  const h = dto.hasil;
  return {
    id: dto.id,
    noOrder: dto.noOrder,
    noRM: dto.noRM,
    namaPasien: dto.namaPasien,
    gender: dto.gender,
    usia: hitungUsia(dto.tanggalLahir, now),
    unitAsal: jadiUnit(dto.unit),
    prioritas,
    dokter: namaPengirim(dto),
    klinis: dto.catatan,
    items,
    modalitas: [...new Set(items.map((i) => i.modalitas))],
    tahap: tahapDari(dto),
    masukAt: ms(dto.createdAt) ?? 0,
    rilisAt: ms(h?.validatedAt),
    targetMenit: TARGET[prioritas],
    draf: h !== null && h.validatedAt === null,
    kritis: h?.kritis ?? 0,
    kritisBelum: h?.kritisBelumKonfirmasi ?? 0,
    radiolog: h?.radiolog || null,
    radiografer: dto.akuisisi?.radiografer ?? [],
    cari: [dto.namaPasien, dto.noRM, dto.noOrder, namaPengirim(dto), ...items.flatMap((i) => [i.nama, i.region, i.acsn ?? "", labelModalitas(i.modalitas)])]
      .join(" ").toLowerCase(),
  };
}

// ── Waktu layanan ───────────────────────────────────────────────────────────

export type StatusTat = "aman" | "dekat" | "lewat";

export const berjalan = (it: RadItem): boolean => it.tahap !== "selesai" && it.tahap !== "ditolak";

/** Menit sejak order masuk sampai laporan dirilis (atau sampai sekarang bila masih berjalan). */
export function menitLayanan(it: RadItem, now: number): number | null {
  if (it.tahap === "ditolak" || !it.masukAt) return null;
  if (it.tahap === "selesai" && !it.rilisAt) return null; // data lama tanpa stempel rilis
  return Math.max(0, Math.floor(((it.rilisAt ?? now) - it.masukAt) / 60_000));
}

export function statusTat(it: RadItem, now: number): StatusTat | null {
  const m = menitLayanan(it, now);
  if (m === null) return null;
  if (m > it.targetMenit) return "lewat";
  if (m >= Math.round(it.targetMenit * 0.8)) return "dekat";
  return "aman";
}

const MENIT_HARI = 1440;

export function fmtMenit(m: number): string {
  if (m < 60) return `${m} mnt`;
  if (m >= 2 * MENIT_HARI) return `${Math.floor(m / MENIT_HARI)} hari`;
  const j = Math.floor(m / 60);
  const s = m % 60;
  return s ? `${j} j ${s} mnt` : `${j} jam`;
}

function hariSama(a: number, b: number): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function fmtWaktuSingkat(t: number, now: number): string {
  const d = new Date(t);
  return hariSama(t, now)
    ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

// ── Saringan ────────────────────────────────────────────────────────────────

export type SaringTahap = "aktif" | Exclude<TahapRad, "ditolak"> | "semua";
export type PenandaRad = "cito" | "kritis" | "lewat";

export interface SaringanRad {
  tahap: SaringTahap;
  unit: UnitAsalRad | "Semua";
  /** Kode modalitas atau "Semua". */
  modalitas: string;
  penanda: readonly PenandaRad[];
  q: string;
}

export const SARING_AWAL: SaringanRad = { tahap: "aktif", unit: "Semua", modalitas: "Semua", penanda: [], q: "" };

const cocokTahap = (it: RadItem, t: SaringTahap): boolean =>
  t === "semua" ? true : t === "aktif" ? berjalan(it) : it.tahap === t;

/** Saring worklist. `abaikan` = dimensi yang dilewati (menghitung angka per opsi dimensi itu). */
export function saringkan(items: readonly RadItem[], s: SaringanRad, now: number, abaikan?: "tahap" | "unit" | "modalitas"): RadItem[] {
  const kata = s.q.trim().toLowerCase();
  return items.filter((it) =>
    (abaikan === "tahap" || cocokTahap(it, s.tahap)) &&
    (abaikan === "unit" || s.unit === "Semua" || it.unitAsal === s.unit) &&
    (abaikan === "modalitas" || s.modalitas === "Semua" || it.modalitas.includes(s.modalitas)) &&
    (!kata || it.cari.includes(kata)) &&
    (!s.penanda.includes("cito") || it.prioritas === "CITO") &&
    (!s.penanda.includes("kritis") || it.kritis > 0) &&
    (!s.penanda.includes("lewat") || (berjalan(it) && statusTat(it, now) === "lewat")),
  );
}

/** Ada saringan selain tahap? (tahap punya penanda sendiri di grup tombol). */
export const adaSaringan = (s: SaringanRad): boolean =>
  s.unit !== "Semua" || s.modalitas !== "Semua" || s.penanda.length > 0 || s.q.trim() !== "";

// ── Ringkasan ubin ──────────────────────────────────────────────────────────

export interface RingkasanRad {
  belum: number;
  belumCito: number;
  periksa: number;
  periksaCito: number;
  ekspertise: number;
  ekspertiseDraf: number;
  lewat: number;
  dekat: number;
  selesaiHariIni: number;
  /** % laporan dirilis hari ini yang ≤ target (null = belum ada). */
  tepatPct: number | null;
  medianMenit: number | null;
  /** Order dengan temuan kritis yang belum dikonfirmasi ke dokter pengirim. */
  kritisBelum: number;
}

export function hitungRingkasan(items: readonly RadItem[], now: number): RingkasanRad {
  const r: RingkasanRad = {
    belum: 0, belumCito: 0, periksa: 0, periksaCito: 0, ekspertise: 0, ekspertiseDraf: 0,
    lewat: 0, dekat: 0, selesaiHariIni: 0, tepatPct: null, medianMenit: null, kritisBelum: 0,
  };
  const durasi: number[] = [];
  let tepat = 0;
  for (const it of items) {
    const cito = it.prioritas === "CITO";
    if (it.tahap === "belum") { r.belum++; if (cito) r.belumCito++; }
    else if (it.tahap === "periksa") { r.periksa++; if (cito) r.periksaCito++; }
    else if (it.tahap === "ekspertise") { r.ekspertise++; if (it.draf) r.ekspertiseDraf++; }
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

// ── Beban per modalitas ─────────────────────────────────────────────────────

export interface BebanModalitas {
  kode: string;
  /** Order yang memuat modalitas ini (order multi-modalitas terhitung di tiap alat). */
  total: number;
  per: Record<Exclude<TahapRad, "ditolak">, number>;
  cito: number;
}

export function bebanPerModalitas(items: readonly RadItem[]): BebanModalitas[] {
  const m = new Map<string, BebanModalitas>();
  for (const it of items) {
    if (it.tahap === "ditolak") continue;
    for (const kode of it.modalitas) {
      let b = m.get(kode);
      if (!b) { b = { kode, total: 0, per: { belum: 0, periksa: 0, ekspertise: 0, selesai: 0 }, cito: 0 }; m.set(kode, b); }
      b.total++;
      b.per[it.tahap]++;
      if (it.prioritas === "CITO" && berjalan(it)) b.cito++;
    }
  }
  const urut = (k: string) => { const i = MODALITAS_URUT.indexOf(k); return i < 0 ? MODALITAS_URUT.length : i; };
  return [...m.values()].sort((a, b) => urut(a.kode) - urut(b.kode));
}

// ── Urutan worklist ─────────────────────────────────────────────────────────

const PRIO_PERINGKAT: Record<PrioritasRad, number> = { CITO: 0, Segera: 1, Rutin: 2 };

export type UrutRad = "prioritas" | "terlama" | "terbaru" | "nama";

export const URUT_LABEL: Record<UrutRad, string> = {
  prioritas: "Prioritas & terlama",
  terlama: "Terlama menunggu",
  terbaru: "Terbaru masuk",
  nama: "Nama A–Z",
};

/** Prioritas: berjalan dulu, lalu temuan kritis belum dilaporkan, CITO → Segera → Rutin, lalu yang terlama. */
export function urutkan(items: readonly RadItem[], urut: UrutRad): RadItem[] {
  const salin = [...items];
  if (urut === "nama") return salin.sort((a, b) => a.namaPasien.localeCompare(b.namaPasien, "id"));
  if (urut === "terbaru") return salin.sort((a, b) => b.masukAt - a.masukAt);
  if (urut === "terlama") return salin.sort((a, b) => a.masukAt - b.masukAt);
  return salin.sort(
    (a, b) =>
      Number(!berjalan(a)) - Number(!berjalan(b)) ||
      Number(b.kritisBelum > 0) - Number(a.kritisBelum > 0) ||
      PRIO_PERINGKAT[a.prioritas] - PRIO_PERINGKAT[b.prioritas] ||
      (berjalan(a) ? a.masukAt - b.masukAt : (b.rilisAt ?? b.masukAt) - (a.rilisAt ?? a.masukAt)),
  );
}
