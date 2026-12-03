// Kontrak DTO catatan & komentar klaim (BFF /api/v1/eklaim/klaim/:id/catatan — C-A23, tabel C-S10).
// Data internal RS (tidak dikirim ke E-Klaim/BPJS). Dua jenis yang sengaja dipisah:
//   • catatan  = keterangan tetap yang menyertai klaim (alasan pemilihan kode, konfirmasi DPJP, kelengkapan
//                berkas). Bisa disematkan supaya tampil di ruang kerja koding.
//   • komentar = pertanyaan/diskusi tim (koder · verifikator internal · casemix). Bisa dibalas dan ditandai
//                selesai.
// Aturan: isi teks polos 1–2000 karakter (ditampilkan apa adanya, tanpa HTML); hanya penulis yang mengubah
// atau menghapus tulisannya; penanda "milik saya" dihitung server dari akun login (bukan dari klien).
// HANYA TIPE (sama dengan klaim.ts) — skema Zod ditambahkan bersama route BFF.

export const TOPIK_CATATAN = ["umum", "koding_idrg", "koding_inacbg", "tarif_rs", "berkas"] as const;
export type TopikCatatan = (typeof TOPIK_CATATAN)[number];

export type JenisCatatan = "catatan" | "komentar";

export const BATAS_ISI_CATATAN = 2000;

export interface BalasanKomentarDTO {
  id: string;
  isi: string;
  oleh: string;
  peran: string;
  milikSaya: boolean;
  at: string;
}

export interface CatatanKlaimDTO {
  id: string;
  klaimId: string;
  jenis: JenisCatatan;
  topik: TopikCatatan;
  isi: string;
  /** Nama tampilan penulis (bukan NIK). */
  oleh: string;
  /** Peran penulis saat menulis, mis. "Koder", "Verifikator internal". */
  peran: string;
  milikSaya: boolean;
  at: string;
  diubahAt: string | null;
  /** Hanya catatan. */
  disematkan: boolean;
  /** Hanya komentar: terbuka = menunggu tindak lanjut. null untuk catatan. */
  status: "terbuka" | "selesai" | null;
  selesai: { oleh: string; at: string } | null;
  /** Hanya komentar. */
  balasan: BalasanKomentarDTO[];
}

export interface TambahCatatanInput {
  jenis: JenisCatatan;
  topik: TopikCatatan;
  isi: string;
}

/** Satu perubahan per permintaan: isi (penulis), sematkan (catatan), atau status (komentar). */
export type UbahCatatanInput = { isi: string } | { disematkan: boolean } | { status: "terbuka" | "selesai" };

export interface BalasKomentarInput {
  isi: string;
}
