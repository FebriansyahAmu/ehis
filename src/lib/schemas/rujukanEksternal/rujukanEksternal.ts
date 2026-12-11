// Zod schema + DTO — Rujukan Keluar (Rujukan Eksternal) per kunjungan; dipakai tab Rujukan Keluar
// IGD dan Disposisi RJ → Rujuk Eksternal.
//
// Dua jalur, DITENTUKAN SERVER dari kunjungan (bukan pilihan client):
//   • "jkn"  — penjamin BPJS + SEP terbit → payload V-Claim `Rujukan/2.0/insert` (t_rujukan) disusun
//              server; No. Rujukan & masa berlaku dari respons BPJS.
//   • "umum" — non-BPJS / SEP belum terbit → surat rujukan RS (nomor internal RJK-…).
// Client hanya mengirim isian klinis (tanggal, tujuan, poli, tipe, pelayanan, kode diagnosa, catatan).
// Peserta, No. SEP, No. Kartu, PPK asal, dokter perujuk, user WS, nama diagnosa = diselesaikan SERVER
// (anti-spoof). `detail` = snapshot penuh → sumber CETAK ULANG.

import { z } from "zod";

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD");
const KodeNama = z.object({
  kode: z.string().trim().max(40).default(""),
  nama: z.string().trim().max(240).default(""),
});

export const JENIS_RUJUKAN = ["jkn", "umum"] as const;
export type JenisRujukan = (typeof JENIS_RUJUKAN)[number];

/** Masa berlaku rujukan keluar (hari sejak tanggal rujukan) — aturan JKN. */
export const MASA_BERLAKU_RUJUKAN_HARI = 90;

// ── Tambah (POST /kunjungan/:id/rujukan) ───────────────────────────────────────
export const RujukanEksternalInput = z.object({
  tglRujukan: TGL,
  tglRencanaKunjungan: TGL,
  jnsPelayanan: z.enum(["1", "2"]),            // 1 Rawat Inap · 2 Rawat Jalan
  tipeRujukan: z.enum(["0", "1", "2"]),        // 0 Penuh · 1 Partial · 2 Balik PRB
  catatan: z.string().trim().max(1000).default(""),
  tujuanRujukan: KodeNama,                      // JKN: kode PPK 8 karakter · umum: nama wajib
  poliTujuan: KodeNama,                         // kosong untuk Balik PRB
  diagnosa: z.object({ kode: z.string().trim().min(3, "Diagnosa rujukan wajib").max(10) }),
});
export type RujukanEksternalInput = z.infer<typeof RujukanEksternalInput>;

export const IdParam = z.object({ id: z.string().uuid() });
export const ItemParam = z.object({ id: z.string().uuid(), itemId: z.string().uuid() });

// ── Snapshot penuh surat rujukan (detail JSONB) — kontrak CETAK (dipakai template A4) ──────
export interface RujukanDetail {
  /** Jalur terbit. Baris lama (sebelum 2026-12) tanpa field ini = belum pernah dikirim ke V-Claim. */
  jenis?: JenisRujukan;
  noRujukan: string;
  tglRujukan: string;             // yyyy-MM-dd
  tglRencanaKunjungan: string;    // yyyy-MM-dd
  tglBerlakuKunjungan?: string;   // yyyy-MM-dd (JKN: dari BPJS; umum: +90 hari)
  jnsPelayanan: "1" | "2";
  tipeRujukan: "0" | "1" | "2";
  catatan?: string;
  asalRujukan: { kode: string; nama: string };
  tujuanRujukan: { kode: string; nama: string };
  poliTujuan: { kode: string; nama: string };
  diagnosa: { kode: string; nama: string };
  peserta: {
    nama: string;
    noKartu: string;
    noMr: string;
    tglLahir: string;
    kelamin: string;
    jnsPeserta: string;
  };
  dokterPerujuk: string;
  noSep?: string;
  terbitAt?: string;   // ISO (server)
  pencatat?: string;   // server-otoritatif
}

// ── DTO ─────────────────────────────────────────────────────────────────────────
export interface RujukanEksternalDTO {
  id: string;
  nomor: string;        // No. Rujukan
  pencatat: string;
  createdAt: string;    // ISO
  detail: RujukanDetail; // snapshot penuh → cetak ulang
}

/** GET /kunjungan/:id/rujukan/konteks — bahan form (semua otoritatif server). */
export interface RujukanKonteksDTO {
  jenis: JenisRujukan;
  /** Alasan jalur "umum" (untuk ditampilkan), null bila JKN. */
  alasanUmum: string | null;
  sep: { noSep: string; tglSep: string; jnsPelayanan: "1" | "2" } | null;
  peserta: {
    nama: string;
    /** No. kartu disamarkan (hanya 4 digit terakhir) — tampilan form. */
    noKartuSamar: string;
    noMr: string;
    tglLahir: string;
    kelamin: string;
    jnsPeserta: string;
  };
  asal: { kode: string; nama: string };
  dokterPerujuk: string;
  /** Nilai `user` payload V-Claim = nama akun login. */
  user: string;
  diagnosa: { id: string; kode: string; nama: string; tipe: string; status: string }[];
  /** Tanggal hari ini menurut zona RS (YYYY-MM-DD) — bawaan tanggal rujukan. */
  hariIni: string;
}
