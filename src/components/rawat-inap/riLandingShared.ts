// Shared helpers landing Rawat Inap (census + informasi tempat tidur) — DB-driven.
// Menurunkan kelas ruangan, status okupansi bed, dan konfigurasi tampilan dari master
// (LocationNode RI) + alokasi bed aktif (BedAllocationDTO). Tanpa data mock.

import type { LocationNode } from "@/components/master/ruangan/ruanganShared";
import type { BedAllocationDTO } from "@/lib/api/bedAllocation";
import type { RIKelas, RIPenjamin } from "@/lib/data";
import { kelasRuangan, ruangInap } from "@/lib/ruangan/jenisRuangan";
import type { KeadaanBed } from "@/lib/ruangan/okupansi";

export interface BedItem {
  bed: LocationNode["beds"][number];
  room: LocationNode;
  kelas: RIKelas;
  state: KeadaanBed;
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
      const state: KeadaanBed =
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

/** Nada BOR — ideal Depkes 60–85%: di bawah = amber, ideal = emerald, padat (> 85) = merah. */
export function borTone(bor: number): { label: string; text: string; bar: string; badge: string } {
  if (bor > 85) return { label: "Padat", text: "text-red-700", bar: "bg-red-500", badge: "bg-red-100 text-red-800" };
  if (bor >= 60) return { label: "Ideal", text: "text-emerald-700", bar: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-800" };
  return { label: "Di bawah ideal", text: "text-amber-700", bar: "bg-amber-400", badge: "bg-amber-100 text-amber-800" };
}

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
