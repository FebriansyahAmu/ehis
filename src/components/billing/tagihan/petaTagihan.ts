import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { StatusBayar } from "@/lib/billing/hitungTagihan";
import type { PenjaminTagihan } from "@/lib/billing/saringanTagihan";
import type { KelasFilter, PenjaminTipe, UnitFilter } from "./tagihanShared";

const UNIT: Record<string, UnitFilter> = { IGD: "IGD", RawatInap: "RI", RawatJalan: "RJ" };

const KELAS: Record<string, KelasFilter> = {
  VIP: "VIP", Kelas_1: "K1", Kelas_2: "K2", Kelas_3: "K3", ICU: "ICU", HCU: "HCU", Isolasi: "K3",
};

const PENJAMIN: Record<string, { tipe: PenjaminTipe; nama: string }> = {
  Umum: { tipe: "umum", nama: "Umum / Pribadi" },
  BPJS_Non_PBI: { tipe: "bpjs", nama: "BPJS Non-PBI" },
  BPJS_PBI: { tipe: "bpjs", nama: "BPJS PBI" },
  Asuransi: { tipe: "asuransi", nama: "Asuransi" },
  Jamkesda: { tipe: "jamkesda", nama: "Jamkesda" },
};

export const unitTagihan = (unit: string): UnitFilter => UNIT[unit] ?? "RI";
export const kelasTagihan = (kelas: string | null, bawaan: KelasFilter = "RJ"): KelasFilter => (kelas && KELAS[kelas]) || bawaan;
export const penjaminTagihan = (tipe: string) => PENJAMIN[tipe] ?? { tipe: "umum" as const, nama: tipe };

export const LABEL_PENJAMIN: Record<PenjaminTagihan, string> = {
  umum: "Umum", penjamin: "Dengan penjamin", bpjs: "BPJS", asuransi: "Asuransi", jamkesda: "Jamkesda",
};
export const NADA_PENJAMIN: Record<PenjaminTipe, BadgeTone> = { umum: "slate", bpjs: "emerald", asuransi: "sky", jamkesda: "amber" };

export const STATUS_BAYAR: Record<StatusBayar, { label: string; nada: BadgeTone }> = {
  Draft: { label: "Belum ada biaya", nada: "slate" },
  "Belum Lunas": { label: "Belum lunas", nada: "rose" },
  "Lunas Sebagian": { label: "Dibayar sebagian", nada: "amber" },
  Lunas: { label: "Lunas", nada: "emerald" },
};

const LABEL_KELAS: Record<string, string> = {
  VIP: "VIP", Kelas_1: "Kelas 1", Kelas_2: "Kelas 2", Kelas_3: "Kelas 3", ICU: "ICU", HCU: "HCU", Isolasi: "Isolasi",
};
const LABEL_UNIT: Record<string, string> = { IGD: "IGD", RawatInap: "Rawat inap", RawatJalan: "Rawat jalan" };

export const labelKelas = (kelas: string): string => LABEL_KELAS[kelas] ?? kelas;
export const labelUnit = (unit: string): string => LABEL_UNIT[unit] ?? unit;
export const tempatRawat = ({ unit, kelas }: { unit: string; kelas: string | null }): string =>
  [labelUnit(unit), unit === "RawatInap" && kelas && labelKelas(kelas)].filter(Boolean).join(" · ");

export const hrefTagihan = (kunjunganId: string): string => `/ehis-billing/tagihan/kunjungan/${encodeURIComponent(kunjunganId)}`;
export const hrefBayar = (kunjunganId: string): string =>
  `/ehis-billing/pembayaran?tab=quick&invoice=${encodeURIComponent(kunjunganId)}`;
export const hrefRefund = (kunjunganId: string): string => `${hrefBayar(kunjunganId)}&mode=refund`;
