// Kontrak DTO berkas klaim (BFF /api/v1/eklaim/klaim/:id/berkas — C-A26, tabel C-S09). HANYA TIPE + konstanta
// (dipakai klien & server); skema Zod input ada di ./berkasInput.ts.
//
// Tiga sumber berkas:
//   • rme      — ditarik dari data EHIS (SEP, resume medis, hasil lab/radiologi, CPPT, triase, tagihan)
//                → server menyusun PDF dari data terkini; tarik ulang memperbarui isi (versi naik).
//   • eklaim   — PDF klaim dari E-Klaim (`claim_print`), hanya klaim yang sudah final.
//   • unggahan — berkas pengguna (PDF/JPG/PNG), mis. laporan operasi dari luar sistem, kartu identitas.
// Isi berkas disimpan terenkripsi di server; hash SHA-256 isi menjadi bukti keutuhan.

export const JENIS_BERKAS = [
  "sep",
  "resume_medis",
  "laboratorium",
  "radiologi",
  "cppt",
  "triase",
  "tagihan",
  "klaim_eklaim",
  "laporan_operasi",
  "resep_obat",
  "surat_rujukan",
  "kartu_identitas",
  "penunjang_lain",
  "lain_lain",
] as const;
export type JenisBerkas = (typeof JENIS_BERKAS)[number];

/** Jenis yang disusun server dari RME / E-Klaim (bisa "ditarik"). */
export const JENIS_TARIK = ["sep", "resume_medis", "laboratorium", "radiologi", "cppt", "triase", "tagihan", "klaim_eklaim"] as const;
export type JenisTarik = (typeof JENIS_TARIK)[number];

/** Jenis yang boleh dipilih saat unggah. */
export const JENIS_UNGGAH = [
  "sep",
  "laporan_operasi",
  "resume_medis",
  "laboratorium",
  "radiologi",
  "resep_obat",
  "surat_rujukan",
  "kartu_identitas",
  "penunjang_lain",
  "lain_lain",
] as const satisfies readonly JenisBerkas[];
export type JenisUnggah = (typeof JENIS_UNGGAH)[number];

export type SumberBerkas = "rme" | "eklaim" | "unggahan";

export const BATAS_UKURAN_BERKAS = 10 * 1024 * 1024; // 10 MB
export const BATAS_KETERANGAN_BERKAS = 500;
export const MIME_UNGGAH = ["application/pdf", "image/jpeg", "image/png"] as const;
export type MimeUnggah = (typeof MIME_UNGGAH)[number];

export interface BerkasDTO {
  id: string;
  jenis: JenisBerkas;
  sumber: SumberBerkas;
  namaFile: string;
  mime: string;
  ukuran: number;
  /** 12 karakter awal SHA-256 isi (bukti keutuhan, tampilan). */
  hashPendek: string;
  keterangan: string | null;
  versi: number;
  /** Ringkasan data sumber saat ditarik, mis. "3 hasil tervalidasi". */
  sumberRingkas: string | null;
  tteStatus: "ber_tte" | "tanpa_tte" | null;
  dibuatOleh: string;
  dibuatAt: string;
  diperbaruiOleh: string | null;
  diperbaruiAt: string;
  /** Berkas rme: data di rekam medis berubah sesudah ditarik (perlu tarik ulang). */
  berubahDiRme: boolean;
}

export type StatusSumber = "tersedia" | "tidak_ada" | "belum_siap";

/** Dokumen yang bisa ditarik untuk klaim ini (per jenis). */
export interface SumberDokumenDTO {
  jenis: JenisTarik;
  status: StatusSumber;
  /** Ringkasan isi (tersedia) atau alasan (tidak_ada / belum_siap) — bahasa pengguna. */
  ringkas: string;
  /** Dokumen wajib untuk klaim ini (mis. resume medis rawat inap, triase bila lewat IGD). */
  wajib: boolean;
  berkasId: string | null;
  berubah: boolean;
}

export interface BerkasKlaimDTO {
  sumber: SumberDokumenDTO[];
  berkas: BerkasDTO[];
}

export interface TarikBerkasInput {
  jenis: JenisTarik;
}

export interface UbahBerkasInput {
  keterangan?: string | null;
  /** Hanya berkas unggahan. */
  jenis?: JenisUnggah;
}

/** Hasil tarik semua: berhasil + yang dilewati beserta alasannya. */
export interface TarikSemuaHasilDTO {
  berkas: BerkasKlaimDTO;
  ditarik: JenisTarik[];
  dilewati: { jenis: JenisTarik; alasan: string }[];
}
