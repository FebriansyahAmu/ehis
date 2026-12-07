// Klaim E-Klaim yang memuat sebuah kunjungan (EG-25) — dipakai pengaman "Batal Selesai" (reopen) di
// rekam medis IGD/RI/RJ. Status kunjungan TIDAK diubah menjadi `Claimed`: papan Selesai, deposit kasir &
// kontrol pasca ranap membaca `Completed` apa adanya — "sudah diklaim" diturunkan dari tabel klaim.

import type { KlaimTahap, StatusBpjs } from "./klaim";

/** Tahap klaim yang mewajibkan konfirmasi eksplisit sebelum kunjungan dibuka kembali. */
export const TAHAP_KONFIRMASI_REOPEN: readonly KlaimTahap[] = ["Final", "Terkirim"];

export interface KlaimTerkaitDTO {
  klaimId: string;
  noSep: string;
  tahap: KlaimTahap;
  statusBpjs: StatusBpjs | null;
  /** ISO — final klaim (claim_final). */
  finalAt: string | null;
  /** ISO — kiriman pertama yang berhasil (BPJS atau Kemenkes). */
  terkirimAt: string | null;
  /** true = tahap Final/Terkirim → reopen wajib dikonfirmasi (`konfirmasiKlaim`). */
  perluKonfirmasi: boolean;
}
