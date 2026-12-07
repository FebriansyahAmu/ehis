// Skema Zod input BFF E-Klaim (/api/v1/eklaim/*) — validasi di boundary route (FLOWS §3). DTO keluaran
// ada di ./klaim.ts (tipe murni, dipakai juga klien browser).

import { z } from "zod";
import { isKodeTarif, KODE_TARIF_LIST } from "@/lib/eklaim/kodeTarif";
import { isBulan } from "@/lib/eklaim/periode";
import { STATUS_BPJS, type KoneksiDTO, type ModeKonektor } from "./klaim";

const Uuid = z.string().uuid("ID tidak valid");
const Versi = z.number().int().nonnegative();

export const KlaimIdParams = z.object({ id: Uuid });

/** Bulan layanan "YYYY-MM" (periode klaim). */
const Bulan = z.string().refine(isBulan, "Bulan layanan tidak valid (format YYYY-MM)");

/** C-A01 `GET /eklaim/kandidat`. */
export const KandidatQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  kesiapan: z.enum(["semua", "siap", "belum"]).optional(),
  jenisRawat: z.enum(["RI", "RJ", "semua"]).optional(),
  kunjunganId: Uuid.optional(),
  bulan: Bulan.optional(),
});

/** C-A02 `GET /eklaim/klaim`. */
export const KlaimListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  kunjunganId: Uuid.optional(),
  bulan: Bulan.optional(),
});

/** C-A03 `POST /eklaim/klaim` — episode ditentukan server dari kunjungan (utama atau pra-admisi). */
export const BuatKlaimInput = z.object({ kunjunganId: Uuid });
export type BuatKlaimInput = z.infer<typeof BuatKlaimInput>;

/** C-A05 / C-A08 / C-A09 / C-A11 / C-A13 / C-A15-segarkan — aksi tulis dengan penjaga versi. */
export const VersiInputSchema = z.object({ expectedVersion: Versi });

/** C-A14 — kirim banyak klaim lewat antrean (Siap kirim di bulan layanan terpilih). */
export const KirimKolektifInputSchema = z.object({
  klaimIds: z.array(Uuid).min(1, "Pilih minimal satu klaim").max(500, "Maksimal 500 klaim sekali kirim"),
});
export type KirimKolektifInput = z.infer<typeof KirimKolektifInputSchema>;

/** C-A25 — entri antrean kirim. */
export const AntreanIdParams = z.object({ id: Uuid });

/** Kode opsi top-up / special CMG — `#` adalah pemisah notasi E-Klaim, jadi tidak boleh ada di dalam kode. */
const KodeOpsi = z.string().trim().min(1).max(20).regex(/^[^#\s]+$/, "Kode opsi tidak valid");

/**
 * C-A07 `POST /eklaim/klaim/:id/grouping` — stage 1 menjalankan grouper; stage 2 memutuskan opsi dari stage 1
 * (`pilihan` kosong = tolak semua, dikirim `#`).
 */
export const GroupingInputSchema = z
  .object({
    sistem: z.enum(["idrg", "inacbg"]),
    stage: z.union([z.literal(1), z.literal(2)]),
    pilihan: z.array(KodeOpsi).max(20, "Maksimal 20 opsi").default([]),
    expectedVersion: Versi,
  })
  .superRefine((v, ctx) => {
    if (v.stage === 1 && v.pilihan.length > 0) {
      ctx.addIssue({ code: "custom", path: ["pilihan"], message: "Pilihan opsi hanya untuk stage 2" });
    }
    if (new Set(v.pilihan).size !== v.pilihan.length) {
      ctx.addIssue({ code: "custom", path: ["pilihan"], message: "Opsi yang sama dipilih dua kali" });
    }
  });
export type GroupingInputParsed = z.infer<typeof GroupingInputSchema>;

const WAJIB_KETERANGAN = new Set(["Pending", "TidakLayak", "Dispute"]);

/** C-A15 `POST /eklaim/klaim/:id/status` — input manual status verifikasi BPJS. */
export const CatatStatusBpjsInputSchema = z
  .object({
    status: z.enum(STATUS_BPJS),
    keterangan: z.string().trim().max(1000).nullable(),
    expectedVersion: Versi,
  })
  .superRefine((v, ctx) => {
    if (WAJIB_KETERANGAN.has(v.status) && !v.keterangan) {
      ctx.addIssue({ code: "custom", path: ["keterangan"], message: "Catatan verifikator wajib untuk status ini" });
    }
  });

/**
 * C-A20 `POST /eklaim/klaim/:id/sitb` — No. Register SITB divalidasi E-Klaim (format resmi belum dipastikan:
 * huruf/angka + pemisah umum `.` `/` `-`, tanpa spasi). `DELETE …/sitb` memakai VersiInputSchema.
 */
export const ValidasiSitbInputSchema = z.object({
  nomorRegister: z
    .string()
    .trim()
    .min(1, "No. Register SITB wajib diisi")
    .max(40, "No. Register SITB maksimal 40 karakter")
    .regex(/^[A-Za-z0-9./-]+$/, "No. Register SITB hanya huruf, angka, titik, garis miring, atau tanda hubung"),
  expectedVersion: Versi,
});

/** C-A18 `DELETE /eklaim/klaim/:id` (body). */
export const HapusKlaimInputSchema = z.object({
  alasan: z.string().trim().min(5, "Alasan minimal 5 karakter").max(500),
  expectedVersion: Versi,
});

// ── Koding (C-A06) & referensi kode (C-A19) ─────────────────

/**
 * Kode ICD-10(-IM) / ICD-9-CM(-IM): huruf/angka + titik opsional (A09 · S72.00 · 74.1 · 00.40).
 * Karakter notasi E-Klaim `#` dan `+` (C-T5) DITOLAK di sini — kode tidak bisa menyusup jadi pemisah.
 */
const KodeIcd = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{1,4}(\.[A-Z0-9]{1,4})?$/, "Format kode tidak valid");

const KodeKodingInputSchema = z.object({
  kode: KodeIcd,
  /** Jumlah prosedur (`+N`); untuk diagnosa diabaikan (selalu 1). */
  jumlah: z.number().int().min(1, "Jumlah minimal 1").max(99, "Jumlah maksimal 99"),
  sumberKlinis: z.string().trim().max(20).nullable(),
});

/** C-A06 `PUT /eklaim/klaim/:id/koding/idrg` — urutan array = urutan kirim (diagnosa pertama = utama). */
export const SimpanKodingInputSchema = z
  .object({
    diagnosa: z.array(KodeKodingInputSchema).max(30, "Maksimal 30 diagnosa"),
    prosedur: z.array(KodeKodingInputSchema).max(50, "Maksimal 50 prosedur"),
    expectedVersion: Versi,
  })
  .superRefine((v, ctx) => {
    // Diagnosa unik; prosedur boleh berulang (setting operasi berbeda, C-T5).
    const lihat = new Set<string>();
    v.diagnosa.forEach((d, i) => {
      if (lihat.has(d.kode)) ctx.addIssue({ code: "custom", path: ["diagnosa", i, "kode"], message: `Diagnosa ${d.kode} tercatat dua kali` });
      lihat.add(d.kode);
    });
  });
export type SimpanKodingInputParsed = z.infer<typeof SimpanKodingInputSchema>;

/** C-A19 `GET /eklaim/referensi/:sistem/:jenis?q=`. */
export const ReferensiParams = z.object({
  sistem: z.enum(["idrg", "inacbg"]),
  jenis: z.enum(["dx", "px"]),
});
export const ReferensiQuerySchema = z.object({
  q: z.string().trim().min(2, "Ketik minimal 2 karakter").max(100),
});

/**
 * C-A22 `PATCH /eklaim/konfigurasi` — field absen = tidak diubah; `null` = kembali ke nilai env server. Kunci
 * tulis-saja (absen/kosong = tidak diubah). `versi` = token konkurensi dari GET (beda → 409, admin lain sudah
 * mengubah); absen = tanpa penjaga (skrip).
 */
export const SimpanKonfigurasiInput = z.object({
  baseUrl: z
    .string()
    .trim()
    .url("URL tidak valid — tulis lengkap, mis. http://192.168.1.10/E-Klaim/ws.php")
    .max(300)
    .refine((v) => /^https?:\/\//i.test(v), "URL harus diawali http:// atau https://")
    .nullable()
    .optional(),
  kunci: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{64}$/, "Kunci enkripsi harus 64 karakter hex (dari menu Setup aplikasi E-Klaim)")
    .optional(),
  kodeTarif: z
    .string()
    .trim()
    .toUpperCase()
    .refine(isKodeTarif, `Kode tarif tidak dikenal — pilih salah satu: ${KODE_TARIF_LIST.join(", ")}`)
    .nullable()
    .optional(),
  bulanWajibRme: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Format YYYY-MM")
    .optional(),
  /** Kebijakan klaim: hari HCU ikut `icu_los` & akomodasi HCU → `rawat_intensif` (PRD Q-E14). */
  hcuDihitungIcu: z.boolean().optional(),
  versi: z.string().trim().min(1).max(80).optional(),
});
export type SimpanKonfigurasiInput = z.infer<typeof SimpanKonfigurasiInput>;

/** Asal nilai efektif: tabel konfigurasi (diubah dari halaman ini) atau env server (bootstrap). */
export type SumberNilai = "konfigurasi" | "env" | "kosong";

/** C-A22 `GET /eklaim/konfigurasi` — kunci TIDAK pernah dikembalikan (hanya keberadaan & sumbernya). */
export interface KonfigurasiEklaimDTO {
  mode: ModeKonektor;
  baseUrl: string | null;
  baseUrlSumber: SumberNilai;
  kunciTersimpan: boolean;
  kunciSumber: "konfigurasi" | "env" | "tiruan" | "kosong";
  kunciDiubahAt: string | null;
  kodeTarif: string | null;
  kodeTarifSumber: SumberNilai;
  bulanWajibRme: string;
  bulanWajibRmeSumber: Exclude<SumberNilai, "kosong">;
  /** Hari HCU ikut dihitung hari ICU (`icu_los`) & akomodasi HCU → `rawat_intensif`. Bawaan false (KMK 834/2010). */
  hcuDihitungIcu: boolean;
  timeoutMs: number;
  diubahOleh: string | null;
  updatedAt: string | null;
  /** Token konkurensi — hash isian konfigurasi (bukan updatedAt: uji koneksi tidak boleh memicu bentrok). */
  versi: string;
  /** Status koneksi seperti dilihat worklist + galat uji terakhir (khusus admin; bisa memuat alamat host). */
  koneksi: KoneksiDTO;
  galatKoneksi: string | null;
  /**
   * Klaim (mode konektor sekarang) yang datanya sudah dikirim ke E-Klaim dan belum terkirim ke BPJS — ditandai
   * basi bila kode tarif diganti, karena data di E-Klaim masih memakai kode lama.
   */
  klaimTerdampak: number;
}

/** Jawaban PATCH: konfigurasi terbaru + jumlah klaim yang baru ditandai basi (kode tarif / kebijakan HCU berganti). */
export interface SimpanKonfigurasiHasilDTO extends KonfigurasiEklaimDTO {
  ditandaiBasi: number;
}
