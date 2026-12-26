import type { StatusBayar } from "./hitungTagihan";

export const STATUS_TAGIHAN = ["belum-lunas", "dibayar-sebagian", "lunas", "tanpa-biaya", "perlu-dikembalikan", "menunggu-deposit"] as const;
export type StatusTagihan = (typeof STATUS_TAGIHAN)[number];

export const PENJAMIN_TAGIHAN = ["umum", "penjamin", "bpjs", "asuransi", "jamkesda"] as const;
export type PenjaminTagihan = (typeof PENJAMIN_TAGIHAN)[number];

export const UNIT_TAGIHAN = ["RawatJalan", "IGD", "RawatInap"] as const;
export type UnitTagihan = (typeof UNIT_TAGIHAN)[number];

export const KELAS_TAGIHAN = ["VIP", "Kelas_1", "Kelas_2", "Kelas_3", "ICU", "HCU", "Isolasi"] as const;
export type KelasTagihan = (typeof KELAS_TAGIHAN)[number];

export const MIN_KATA = 2;
export const MAKS_KATA = 80;
export const MAKS_RINGKASAN = 5_000;

export interface SaringanTagihan {
  q?: string;
  kunjunganId?: string;
  status?: StatusTagihan;
  unit?: UnitTagihan;
  penjamin?: PenjaminTagihan;
  kelas?: KelasTagihan;
  dari?: string;
  sampai?: string;
}

interface BarisBayar {
  billingStatus: StatusBayar;
  dibayar: number;
  lebihBayar: number;
}

const COCOK: Record<StatusTagihan, (baris: BarisBayar) => boolean> = {
  "belum-lunas": ({ billingStatus }) => billingStatus === "Belum Lunas" || billingStatus === "Lunas Sebagian",
  "dibayar-sebagian": ({ billingStatus }) => billingStatus === "Lunas Sebagian",
  lunas: ({ billingStatus }) => billingStatus === "Lunas",
  "tanpa-biaya": ({ billingStatus }) => billingStatus === "Draft",
  "perlu-dikembalikan": ({ lebihBayar }) => lebihBayar > 0,
  "menunggu-deposit": ({ dibayar }) => dibayar <= 0,
};

export const cocokStatus = (status: StatusTagihan | undefined, baris: BarisBayar): boolean => !status || COCOK[status](baris);
