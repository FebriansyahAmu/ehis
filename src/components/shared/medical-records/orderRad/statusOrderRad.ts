import type { KelompokOrder } from "../order/BingkaiRiwayat";

interface StatusOrder {
  kelompok: KelompokOrder;
  label: string;
  badge: string;
  dot: string;
}

const STATUS: Record<string, StatusOrder> = {
  Menunggu: { kelompok: "belum", label: "Belum diterima", badge: "bg-amber-50 text-amber-800 ring-1 ring-amber-200", dot: "bg-amber-400" },
  Diterima: { kelompok: "proses", label: "Diterima Radiologi", badge: "bg-sky-50 text-sky-800 ring-1 ring-sky-200", dot: "bg-sky-500" },
  Diperiksa: { kelompok: "proses", label: "Sedang diperiksa", badge: "bg-sky-50 text-sky-800 ring-1 ring-sky-200", dot: "bg-sky-400" },
  Divalidasi: { kelompok: "proses", label: "Menunggu rilis", badge: "bg-cyan-50 text-cyan-800 ring-1 ring-cyan-200", dot: "bg-cyan-500" },
  Selesai: { kelompok: "selesai", label: "Hasil dirilis", badge: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200", dot: "bg-emerald-500" },
  Ditolak: { kelompok: "lain", label: "Ditolak", badge: "bg-rose-50 text-rose-800 ring-1 ring-rose-200", dot: "bg-rose-400" },
  Dibatalkan: { kelompok: "lain", label: "Dibatalkan", badge: "bg-slate-100 text-slate-600 ring-1 ring-slate-200", dot: "bg-slate-400" },
};

const LATAR: Record<KelompokOrder, string> = {
  belum: "bg-amber-50/60 hover:bg-amber-100/60",
  proses: "bg-sky-50/50 hover:bg-sky-100/50",
  selesai: "bg-emerald-50/50 hover:bg-emerald-100/50",
  lain: "bg-rose-50/50 hover:bg-rose-100/50",
};

export const statusOrderRad = (status: string): StatusOrder => STATUS[status] ?? { ...STATUS.Dibatalkan, kelompok: "belum", label: status || "—" };
export const kelompokOrderRad = (status: string): KelompokOrder => statusOrderRad(status).kelompok;
export const latarOrderRad = (status: string): string => LATAR[kelompokOrderRad(status)];
