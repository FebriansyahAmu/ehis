// Aturan isian Rujukan Keluar (V-Claim Rujukan/2.0/insert + klinis) — MURNI, tanpa DB/IO.
// Dipakai rujukanEksternalService (penentu akhir) dan diuji unit. Tanggal = kalender "YYYY-MM-DD".

import {
  MASA_BERLAKU_RUJUKAN_HARI,
  type JenisRujukan,
  type RujukanEksternalInput,
} from "@/lib/schemas/rujukanEksternal/rujukanEksternal";

/** "YYYY-MM-DD" + n hari → "YYYY-MM-DD" (aritmetika tanggal kalender, UTC). */
export function tambahHari(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + n * 86_400_000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Aturan isian (V-Claim + klinis), murni — diuji tanpa DB.
 * Mengembalikan daftar galat per field; kosong = valid.
 */
export function periksaIsian(
  input: RujukanEksternalInput,
  ctx: { jenis: JenisRujukan; hariIni: string; tglSep?: string },
): Record<string, string> {
  const g: Record<string, string> = {};
  if (input.tglRujukan > ctx.hariIni) g.tglRujukan = "Tanggal rujukan tidak boleh melewati hari ini.";
  if (ctx.tglSep && input.tglRujukan < ctx.tglSep) g.tglRujukan = "Tanggal rujukan tidak boleh sebelum tanggal SEP.";
  if (input.tglRencanaKunjungan < input.tglRujukan) {
    g.tglRencanaKunjungan = "Rencana kunjungan tidak boleh sebelum tanggal rujukan.";
  } else if (input.tglRencanaKunjungan > tambahHari(input.tglRujukan, MASA_BERLAKU_RUJUKAN_HARI)) {
    g.tglRencanaKunjungan = `Rencana kunjungan melewati masa berlaku rujukan (${MASA_BERLAKU_RUJUKAN_HARI} hari).`;
  }
  const prb = input.tipeRujukan === "2";
  if (prb && input.jnsPelayanan !== "2") g.jnsPelayanan = "Rujuk Balik PRB hanya untuk rawat jalan.";
  if (ctx.jenis === "jkn") {
    if (!/^[0-9A-Z]{8}$/i.test(input.tujuanRujukan.kode)) g.tujuanRujukan = "Pilih faskes tujuan dari referensi BPJS (kode PPK 8 karakter).";
    if (!prb && !input.poliTujuan.kode) g.poliTujuan = "Poli tujuan wajib untuk rujukan penuh/partial.";
  } else if (input.tujuanRujukan.nama.trim().length < 3) {
    g.tujuanRujukan = "Nama faskes tujuan wajib diisi.";
  }
  return g;
}
