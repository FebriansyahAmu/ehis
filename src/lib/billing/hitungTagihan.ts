export type StatusBayar = "Draft" | "Belum Lunas" | "Lunas Sebagian" | "Lunas";

export interface PenyesuaianTagihan {
  diskonInvoice: number;
  materai: number;
  ppnPct: number;
}

export const TANPA_PENYESUAIAN: PenyesuaianTagihan = { diskonInvoice: 0, materai: 0, ppnPct: 0 };

export function totalTagihan(subtotal: number, { diskonInvoice, materai, ppnPct }: PenyesuaianTagihan): number {
  const sesudahDiskon = Math.max(0, subtotal - diskonInvoice);
  return sesudahDiskon + Math.round((sesudahDiskon * ppnPct) / 100) + materai;
}

interface BarisKamar {
  kategori: string;
  untariffed?: boolean;
  voided?: boolean;
}

export const kamarBelumBertarif = (baris: readonly BarisKamar[]): boolean =>
  baris.some((b) => b.kategori === "Akomodasi" && b.untariffed && !b.voided);

export const sisaTagihan = (total: number, dibayar: number): number => Math.max(0, total - dibayar);

export const lebihBayar = (final: boolean, total: number, dibayar: number): number => (final ? Math.max(0, dibayar - total) : 0);

export function statusBayar({ bruto, total, dibayar }: { bruto: number; total: number; dibayar: number }): StatusBayar {
  if (bruto <= 0 && total <= 0) return "Draft";
  if (dibayar >= total) return "Lunas";
  return dibayar > 0 ? "Lunas Sebagian" : "Belum Lunas";
}
