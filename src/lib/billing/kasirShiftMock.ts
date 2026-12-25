import type { KasShift } from "./kasShift";

export type CounterId = "Kasir-1" | "Kasir-2" | "Kasir-3" | "Kasir-IGD";

export type ShiftStatus = "Open" | "Closed";

export const COUNTER_LIST: { id: CounterId; nama: string; lokasi: string }[] = [
  { id: "Kasir-1",   nama: "Kasir Utama",       lokasi: "Loket Depan, Lt. 1" },
  { id: "Kasir-2",   nama: "Kasir Rawat Inap",  lokasi: "Lt. 2, Sebelah Apotek" },
  { id: "Kasir-3",   nama: "Kasir Rawat Jalan", lokasi: "Lt. 1, Lobby Poli" },
  { id: "Kasir-IGD", nama: "Kasir IGD",         lokasi: "Pintu IGD 24 Jam" },
];

export interface ShiftMetodeBreakdown {
  Tunai:    number;
  Transfer: number;
  QRIS:     number;
  EDC:      number;
  Voucher:  number;
}

export interface SetoranRecord {
  noSetor: string;
  tanggalSerah: string;
  penerima: string;
  nominal: number;
  penyetor?: string;
  catatan?: string | null;
}

export interface KasirShift extends KasShift {
  id: string;
  counter: CounterId;
  kasirNama: string;
  status: ShiftStatus;
  bukaAt: string;
  bukaCatatan?: string;
  totalByMetode: ShiftMetodeBreakdown;
  totalTransaksi: number;
  totalRefund: number;
  tutupAt?: string;
  tutupSaldoAkhir?: number;
  selisih?: number;
  tutupCatatan?: string;
  supervisor?: string;
  setoran?: SetoranRecord;
}

export function totalShiftAll(breakdown: ShiftMetodeBreakdown): number {
  return breakdown.Tunai + totalShiftNonTunai(breakdown);
}

export function totalShiftNonTunai(breakdown: ShiftMetodeBreakdown): number {
  return breakdown.Transfer + breakdown.QRIS + breakdown.EDC + breakdown.Voucher;
}

export function formatDuration(bukaAt: string, sampai: string = new Date().toISOString()): string {
  const start = new Date(bukaAt).getTime();
  const end = new Date(sampai).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return "—";
  const diffMin = Math.floor((end - start) / 60_000);
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}

export function formatJam(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function formatTanggalShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
}

export function isCounterOccupied(counter: CounterId, shifts: KasirShift[]): boolean {
  return shifts.some((s) => s.status === "Open" && s.counter === counter);
}
