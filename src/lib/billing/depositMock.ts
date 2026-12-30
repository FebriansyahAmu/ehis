import type { KelasFilter, PenjaminTipe } from "@/components/billing/tagihan/tagihanShared";

export type AdmisiKategori = "RI Baru" | "Pre-Op Major" | "ICU Admisi";

export interface PasienAdmisi {
  id: string;
  noKunjungan: string;
  pasien: {
    nama: string;
    noRM: string;
    gender: "L" | "P";
    age: number;
  };
  kelas: KelasFilter;
  penjamin: { tipe: PenjaminTipe; nama: string };
  terdaftarPada: string;
}

// ── Suggest amount per kelas (single-day rate × LOS) ────

/**
 * Tarif akomodasi per hari per kelas (Rp). Mock — backend ambil dari
 * Master Tarif dengan join ke Penjamin (BPJS rate vs Umum rate).
 */
const ICU_PER_HARI = 1_500_000;
const KAMAR_PER_HARI: Partial<Record<KelasFilter, number>> = {
  VIP: 2_000_000, K1: 1_200_000, K2: 800_000, K3: 450_000, HCU: 1_000_000, Isolasi: 800_000, RJ: 100_000,
};

export const perkiraanKamar = (kelas: KelasFilter): number => KAMAR_PER_HARI[kelas] ?? ICU_PER_HARI;

/** Estimasi LOS default per kategori admisi (hari). */
const DEFAULT_LOS: Record<AdmisiKategori, number> = {
  "RI Baru":      5,
  "Pre-Op Major": 7,    // 1 hari pre-op + recovery 6 hari
  "ICU Admisi":   3,
};

/**
 * Suggest nominal deposit awal berdasarkan kelas + estimasi LOS + buffer 30%
 * untuk obat/tindakan. Pasien BPJS biasanya butuh deposit lebih kecil
 * (cuma cover non-cover items).
 */
export function suggestDeposit(input: {
  kelas: KelasFilter;
  losDays?: number;
  kategori: AdmisiKategori;
  penjaminTipe: PenjaminTipe;
}): {
  base: number;
  buffer: number;
  total: number;
  rateInfo: string;
} {
  const ratePerHari = perkiraanKamar(input.kelas);
  const los = input.losDays ?? DEFAULT_LOS[input.kategori];
  const base = ratePerHari * los;

  // BPJS / Jamkesda hanya cover non-formularium + selisih kelas — deposit lebih kecil
  const bufferPct = input.penjaminTipe === "umum" ? 0.30
                  : input.penjaminTipe === "asuransi" ? 0.20
                  : 0.10;  // BPJS / Jamkesda
  const buffer = Math.round(base * bufferPct);
  const total = base + buffer;

  return {
    base,
    buffer,
    total,
    rateInfo: `${formatRupiahShort(ratePerHari)}/hari × ${los} hari`,
  };
}

function formatRupiahShort(v: number): string {
  if (v >= 1_000_000) return `Rp ${(v / 1_000_000).toFixed(1).replace(".0", "")}jt`;
  if (v >= 1_000)     return `Rp ${(v / 1_000).toFixed(0)}rb`;
  return `Rp ${v}`;
}
