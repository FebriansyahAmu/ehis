// Register Narkotika & Psikotropika — laporan bulanan (kartu stok + rekap format SIPNAP).
// UU 35/2009 · UU 5/1997 · PMK 3/2015. Sumber tunggal: katalog master.Obat (golongan N/P) +
// ledger inventory.StockMovement + saldo inventory.StockBalance. Baris Keluar dari dispensing
// resep (refType RESEP_DISPENSING) membawa identitas pasien · dokter · apoteker.
// GET /api/v1/farmasi/register-np?bulan=YYYY-MM&lokasiId=

import { z } from "zod";

export const RegisterNarPsiQuery = z.object({
  bulan: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Bulan harus berformat YYYY-MM"),
  lokasiId: z.string().uuid("Lokasi tidak valid").optional(),
});
export type RegisterNarPsiQuery = z.infer<typeof RegisterNarPsiQuery>;

export type NarPsiKategori = "Narkotika" | "Psikotropika";
export type MutasiJenis = "IN" | "OUT" | "TRANSFER" | "ADJUST" | "OPNAME";

/** Identitas legal pengeluaran ke pasien (dari order resep yang didispensasi). */
export interface RegisterNpResepDTO {
  resepId: string;
  noRM: string;
  namaPasien: string;
  dokter: string;
  apoteker: string | null;
  petugas2: string | null;
  doubleCheck: boolean | null;
}

export interface RegisterNpMutasiDTO {
  id: string;
  waktu: string; // ISO
  jenis: MutasiJenis;
  /** Perubahan saldo DALAM lingkup (semua lokasi / satu lokasi); transfer antar lokasi di lingkup "semua" = 0. */
  delta: number;
  /** Saldo sesudah baris ini (saldo berjalan). */
  saldo: number;
  refType: string | null;
  refNo: string | null;
  lokasiAsal: string | null;
  lokasiTujuan: string | null;
  petugas: string;
  alasan: string | null;
  /** Pembalikan dispensing (resep dibatalkan sesudah diserahkan). */
  pembalikan: boolean;
  resep: RegisterNpResepDTO | null;
}

export interface RegisterNpObatDTO {
  obatId: string;
  kode: string;
  nama: string;
  namaDagang: string;
  kekuatan: string;
  bentuk: string;
  satuan: string;
  golongan: string;
  kategori: NarPsiKategori;
  /** Item pernah tercatat di Inventory (punya saldo di lokasi mana pun dalam lingkup). */
  punyaStok: boolean;
  /** Σ reorder point dalam lingkup (0 = belum diatur). */
  rop: number;
  saldoKini: number;
  awal: number;
  masuk: number;
  keluar: number;
  penyesuaian: number;
  akhir: number;
  /** Jumlah keluar untuk resep pasien (bagian dari `keluar`). */
  keluarResep: number;
  mutasi: RegisterNpMutasiDTO[];
}

export interface RegisterNarPsiDTO {
  bulan: string;
  /** Awal & akhir (eksklusif) bulan, zona RS. */
  dari: string;
  sampai: string;
  /** Bulan berjalan → stok akhir = saldo saat ini. */
  berjalan: boolean;
  lokasiId: string | null;
  lokasi: { id: string; nama: string }[];
  obat: RegisterNpObatDTO[];
  dibuatAt: string;
}
