// Shared helpers landing Rawat Inap (census + informasi tempat tidur) — DB-driven.
// Menurunkan kelas ruangan, status okupansi bed, dan konfigurasi tampilan dari master
// (LocationNode RI) + alokasi bed aktif (BedAllocationDTO). Tanpa data mock.

import type { LucideIcon } from "lucide-react";
import { Activity, Baby, BedDouble, Crown, Heart, HeartPulse, MonitorDot, ShieldAlert, Star, ToyBrick, Users } from "lucide-react";
import type { LocationNode } from "@/components/master/ruangan/ruanganShared";
import type { BedAllocationDTO } from "@/lib/api/bedAllocation";
import type { RIKelas, RIPenjamin } from "@/lib/data";
import { KELAS_BANGSAL, KELAS_KHUSUS, LABEL_KELAS, kelasRuangan, ruangInap } from "@/lib/ruangan/jenisRuangan";

export type BedState = "available" | "occupied" | "reserved" | "inactive";

export interface BedItem {
  bed: LocationNode["beds"][number];
  room: LocationNode;
  kelas: RIKelas;
  state: BedState;
  alloc?: BedAllocationDTO;
}

export const riKelasOf = (room: LocationNode): RIKelas => kelasRuangan(room) ?? "Kelas_3";

/** Filter tree → ruangan RI saja (punya bed). */
export function riRoomsFromTree(tree: { type: string }[]): LocationNode[] {
  return (tree as LocationNode[]).filter(
    (n) => n.type === "Location" && ruangInap(n.locationType),
  );
}

/** Susun daftar bed RI + status okupansi (gabung master bed × alokasi aktif). */
export function buildBedItems(rooms: LocationNode[], allocByBed: Map<string, BedAllocationDTO>): BedItem[] {
  const items: BedItem[] = [];
  for (const room of rooms) {
    const kelas = riKelasOf(room);
    for (const bed of room.beds) {
      const alloc = allocByBed.get(bed.id);
      const state: BedState =
        bed.status !== "active"
          ? "inactive"
          : alloc?.status === "Occupied"
            ? "occupied"
            : alloc?.status === "Reserved"
              ? "reserved"
              : "available";
      items.push({ bed, room, kelas, state, alloc });
    }
  }
  return items;
}

export interface BedCounts {
  total: number;
  occupied: number;
  reserved: number;
  available: number;
  inactive: number;
  /** Bed aktif (total − nonaktif) — basis BOR. */
  active: number;
  /** % okupansi = terisi / bed aktif. */
  bor: number;
}

export function countBeds(items: BedItem[]): BedCounts {
  const occupied = items.filter((b) => b.state === "occupied").length;
  const reserved = items.filter((b) => b.state === "reserved").length;
  const available = items.filter((b) => b.state === "available").length;
  const inactive = items.filter((b) => b.state === "inactive").length;
  const active = items.length - inactive;
  return {
    total: items.length,
    occupied, reserved, available, inactive, active,
    bor: active === 0 ? 0 : Math.round((occupied / active) * 100),
  };
}

// ── Konfigurasi tampilan per-kelas ───────────────────────────────────────────
// Warna kelas = IDENTITAS (ikon kecil/titik), bukan status. Status okupansi punya palet sendiri
// (BED_STATE_TONE) sehingga keduanya tak berebut perhatian. Tanpa ungu/violet/indigo.
export interface KelasCfg {
  label: string;
  icon: LucideIcon;
  /** Ubin ikon lembut (bg-100 + teks-700). */
  tile: string;
  /** Titik identitas kelas (bg-500). */
  dot: string;
}

const INTENSIF = { tile: "bg-rose-100 text-rose-700", dot: "bg-rose-500" };

export const RI_KELAS_CFG: Record<RIKelas, KelasCfg> = {
  ICU:           { label: LABEL_KELAS.ICU,           icon: Activity,    ...INTENSIF },
  ICCU:          { label: LABEL_KELAS.ICCU,          icon: Heart,       ...INTENSIF },
  NICU:          { label: LABEL_KELAS.NICU,          icon: Baby,        ...INTENSIF },
  PICU:          { label: LABEL_KELAS.PICU,          icon: ToyBrick,    ...INTENSIF },
  Intensif_Lain: { label: LABEL_KELAS.Intensif_Lain, icon: MonitorDot,  ...INTENSIF },
  HCU:           { label: LABEL_KELAS.HCU,           icon: HeartPulse,  tile: "bg-orange-100 text-orange-700", dot: "bg-orange-500" },
  Isolasi:       { label: LABEL_KELAS.Isolasi,       icon: ShieldAlert, tile: "bg-teal-100 text-teal-700",     dot: "bg-teal-500" },
  VIP:           { label: LABEL_KELAS.VIP,           icon: Crown,       tile: "bg-amber-100 text-amber-700",   dot: "bg-amber-500" },
  Kelas_1:       { label: LABEL_KELAS.Kelas_1,       icon: Star,        tile: "bg-sky-100 text-sky-700",       dot: "bg-sky-500" },
  Kelas_2:       { label: LABEL_KELAS.Kelas_2,       icon: BedDouble,   tile: "bg-cyan-100 text-cyan-700",     dot: "bg-cyan-500" },
  Kelas_3:       { label: LABEL_KELAS.Kelas_3,       icon: Users,       tile: "bg-slate-200 text-slate-700",   dot: "bg-slate-500" },
};

// ── Palet status okupansi bed (satu sumber untuk ringkasan, bilah komposisi, peta) ──
// Terisi = keadaan normal bangsal → biru langit tenang (bukan merah); merah dipakai hanya
// untuk BOR padat. Tersedia = emerald (aksen modul), dipesan = amber (perlu tindak lanjut).
export interface StateTone {
  label: string;
  /** Segmen bilah/titik. */
  bar: string;
  /** Teks angka/label. */
  text: string;
  /** Permukaan ubin bed di peta. */
  surface: string;
}

export const BED_STATE_TONE: Record<BedState, StateTone> = {
  occupied:  { label: "Terisi",   bar: "bg-sky-500",     text: "text-sky-700",     surface: "bg-sky-50/70 ring-sky-200/80" },
  reserved:  { label: "Dipesan",  bar: "bg-amber-400",   text: "text-amber-700",   surface: "bg-amber-50/80 ring-amber-200/80" },
  available: { label: "Tersedia", bar: "bg-emerald-500", text: "text-emerald-700", surface: "bg-white ring-emerald-200" },
  inactive:  { label: "Nonaktif", bar: "bg-slate-300",   text: "text-slate-500",   surface: "bg-slate-50 ring-0 outline-1 outline-dashed outline-slate-300" },
};

export const BED_STATE_ORDER: BedState[] = ["occupied", "reserved", "available", "inactive"];

/** Nada BOR — ideal Depkes 60–85%: di bawah = amber, ideal = emerald, padat (> 85) = merah. */
export function borTone(bor: number): { label: string; text: string; bar: string; badge: string } {
  if (bor > 85) return { label: "Padat", text: "text-red-700", bar: "bg-red-500", badge: "bg-red-100 text-red-800" };
  if (bor >= 60) return { label: "Ideal", text: "text-emerald-700", bar: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-800" };
  return { label: "Di bawah ideal", text: "text-amber-700", bar: "bg-amber-400", badge: "bg-amber-100 text-amber-800" };
}

export const RI_KELAS_ORDER: RIKelas[] = [...KELAS_KHUSUS, ...KELAS_BANGSAL];

export const RI_PENJAMIN_LABEL: Record<RIPenjamin, string> = {
  BPJS_PBI: "BPJS PBI", BPJS_Non_PBI: "BPJS Non-PBI",
  Umum: "Umum", Asuransi: "Asuransi", Jamkesda: "Jamkesda",
};

/** Map tipe penjamin kunjungan (TipePenjamin) → RIPenjamin (sama domain). */
export function toRIPenjamin(tipe: string): RIPenjamin {
  switch (tipe) {
    case "BPJS_PBI": return "BPJS_PBI";
    case "BPJS_Non_PBI": return "BPJS_Non_PBI";
    case "Asuransi": return "Asuransi";
    case "Jamkesda": return "Jamkesda";
    default: return "Umum";
  }
}

/** Umur dari tanggal lahir ISO (YYYY-MM-DD). 0 bila tak ada. */
export function ageFrom(tglLahirIso: string | null): number {
  if (!tglLahirIso) return 0;
  const d = new Date(tglLahirIso);
  if (Number.isNaN(d.getTime())) return 0;
  const diff = Date.now() - d.getTime();
  return Math.max(0, Math.floor(diff / (365.25 * 24 * 3600 * 1000)));
}

/** Hari ke-N rawat (selisih tanggal kalender admit→hari ini, inklusif). */
export function hariKeFrom(admitIso: string): number {
  const a = new Date(admitIso);
  if (Number.isNaN(a.getTime())) return 1;
  const a0 = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const t = new Date();
  const t0 = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.max(1, Math.round((t0.getTime() - a0.getTime()) / (24 * 3600 * 1000)) + 1);
}

export function isToday(iso: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

/** "baru saja" · "12 mnt lalu" · "3 jam lalu" · "2 hari lalu" — waktu relatif sejak `iso`. */
export function relatif(iso: string, now: number = Date.now()): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const mnt = Math.max(0, Math.floor((now - t) / 60_000));
  if (mnt < 1) return "baru saja";
  if (mnt < 60) return `${mnt} mnt lalu`;
  const jam = Math.floor(mnt / 60);
  if (jam < 24) return `${jam} jam lalu`;
  return `${Math.floor(jam / 24)} hari lalu`;
}

/** Tanggal + jam lokal ringkas: "12 Des, 08.30". */
export function fmtTglJam(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Tanggal lokal ringkas: "12 Des 2026". */
export function fmtTgl(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

/** Inisial 2 huruf dari nama ("Siti Rahayu" → "SR"). */
export function inisial(nama: string): string {
  const k = nama.trim().split(/\s+/).filter(Boolean);
  return ((k[0]?.[0] ?? "") + (k.length > 1 ? k[k.length - 1][0] : "")).toUpperCase() || "?";
}

/** Segmen komposisi okupansi (urutan tetap) — dipakai bilah ringkasan & peta. */
export function komposisi(c: BedCounts): { state: BedState; n: number }[] {
  return BED_STATE_ORDER.map((state) => ({ state, n: c[state] })).filter((x) => x.n > 0);
}
