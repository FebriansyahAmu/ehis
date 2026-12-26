// Projeksi Billing (READ-ONLY, Slice 1) — charge invoice DIPROYEKSIKAN dari tabel order klinis
// per kunjungan (Tindakan + Resep + Lab + Rad + BMHP + Akomodasi). ORDER = sumber kebenaran; billing
// tidak menyalin baris. Harga = SNAPSHOT saat order (kecuali akomodasi = rate per kelas). Bentuk
// `BillingChargeDTO` selaras ChargeItem UI (components/billing/invoice/invoiceShared) agar FE
// merender tanpa remap berat. Tanpa persist — pembayaran & penyesuaian menyusul (Slice 2+).

import type { StatusBayar } from "@/lib/billing/hitungTagihan";
import type { StatusTagihan } from "@/lib/billing/saringanTagihan";

export type BillingCoverage = "Penjamin" | "Pasien" | "Mixed";

export type BillingSourceModul =
  | "IGD" | "RI" | "RJ" | "Farmasi" | "Lab" | "Rad" | "Akomodasi" | "Adjustment";

export type BillingKategori =
  | "Akomodasi" | "Administrasi" | "Tindakan" | "Lab" | "Rad" | "Obat & BMHP" | "Jasa Dokter" | "Lain-lain";

export interface BillingChargeDTO {
  id: string;
  tanggalISO: string;       // ISO — waktu order/tindakan (atau hari akomodasi)
  nama: string;
  sourceModul: BillingSourceModul;
  sourceRef: string;        // stable dedupe key (tindakan:… / lab:… / akomodasi:…)
  kategori: BillingKategori;
  qty: number;
  satuan: string;
  hargaSatuan: number;      // Rp (0 bila belum bertarif)
  coverage: BillingCoverage;
  /** Harga snapshot null (belum bertarif saat order) → ditandai; hargaSatuan=0. */
  untariffed?: boolean;
  // Overlay penyesuaian per-baris (billing.ItemAdjustment) — diisi saat baca (Slice 2d Fase 2).
  diskonItem?: number;      // Rp aktual dikurangi (net = gross − diskonItem)
  alasanDiskon?: string;
  voided?: boolean;         // baris di-void → net 0
  voidReason?: string;
}

// Baris worklist "Tagihan Kunjungan" — 1 kunjungan + total proyeksi (order + akomodasi).
export interface BillingKunjunganRowDTO {
  kunjunganId: string;
  noKunjungan: string;
  unit: string;             // IGD | RawatInap | RawatJalan
  status: string;
  locked: boolean;
  waktuKunjungan: string;   // ISO
  selesaiAt: string | null;
  pasien: { noRM: string; nama: string; gender: "L" | "P"; age: number };
  penjaminTipe: string;
  kelas: string | null;
  total: number;
  /** Tarif RS bruto = total sebelum diskon per-baris (baris void tetap dikeluarkan). Dipakai E-Klaim. */
  bruto?: number;
  itemCount: number;        // jumlah baris order (tanpa akomodasi)
  dibayar: number;          // Σ payment non-void (0 bila belum ada invoice/bayar)
  sisa: number;             // max(0, total − dibayar)
  lebihBayar: number;
  billingStatus: StatusBayar;
  lifecycle: "Draft" | "Final"; // status FINALISASI (charge beku vs proyeksi hidup)
}

export interface AngkaTagihan {
  jumlah: number;
  total: number;
  sisa: number;
}

export interface RingkasanTagihanDTO {
  semua: AngkaTagihan;
  perStatus: Record<Exclude<StatusTagihan, "menunggu-deposit">, AngkaTagihan>;
  lebihBayar: number;
  terbesar: BillingKunjunganRowDTO[];
  terlebih: BillingKunjunganRowDTO[];
  terpotong: boolean;
}

export interface BillingProjectionDTO {
  kunjunganId: string;
  noKunjungan: string;
  unit: string;             // IGD | RawatInap | RawatJalan (raw kunjungan.unit)
  status: string;           // status kunjungan
  locked: boolean;          // rekam medis terkunci (Completed)
  selesaiAt: string | null; // ISO — waktu selesai efektif
  pasien: { id: string; noRM: string; nama: string };
  penjaminTipe: string;     // BPJS_Non_PBI | BPJS_PBI | Umum | Asuransi | Jamkesda
  kelas: string | null;     // kelas KAMAR (RI)
  kelasHak: string | null;  // hak kelas — basis tagihan akomodasi (titipan)
  noSep: string | null;
  items: BillingChargeDTO[];
  subtotal: number;         // Σ qty×hargaSatuan (untariffed = 0)
  untariffedCount: number;  // jumlah item tanpa tarif (perlu ditinjau billing)
}
