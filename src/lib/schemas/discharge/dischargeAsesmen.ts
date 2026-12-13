// Zod schema + DTO — Discharge Planning: Skrining & Asesmen Pemulangan (STARKES 2024: PP 1 butir m,
// AKP 5, KE 3) + input risiko rawat ulang LACE. Katalog/aturan: lib/discharge/katalogDischarge.ts.
// `kondisiPulang` & `riwayatReadmisi` = kolom lama (kondisi keluar kini milik Disposisi di tab Pasien
// Pulang; rawat ulang masuk kriteria skrining) — tetap diterima agar revisi lama terbaca.
// Semua field boleh kosong "" (draft parsial disimpan; kelengkapan = urusan FE/checklist).
// Append-only "latest wins" per kunjungan; pencatat = actor login (Service).

import { z } from "zod";
import {
  KESEDIAAN, TRANSPORTASI, TUJUAN_PULANG,
  type KesiapanBelajar, type LaceInput, type Skrining,
} from "@/lib/discharge/katalogDischarge";

// ── Vocab terkontrol ("" = belum diisi) ──────────────────────────────────────
const orEmpty = <T extends readonly [string, ...string[]]>(vals: T) =>
  z.enum([...vals, ""] as unknown as [string, ...string[]]).default("");

export const KondisiPulang   = ["Sembuh", "Membaik", "Belum Sembuh", "APS", "Rujuk", "Meninggal"] as const;
export const HubunganCaregiver = ["Suami", "Istri", "Anak", "Orang Tua", "Saudara", "Lainnya"] as const;
export const KemampuanCaregiver = ["Mampu", "Perlu Pendampingan", "Tidak Mampu"] as const;
export const DukunganKeluarga = ["Ada & Mampu", "Ada tapi Terbatas", "Tidak Ada"] as const;
export const KepatuhanObat    = ["Patuh", "Kadang", "Tidak Patuh"] as const;
export const RiwayatReadmisi  = ["Tidak", "1x", ">1x"] as const;

const nilaiOf = <T extends readonly { value: string }[]>(arr: T) => arr.map((o) => o.value) as unknown as readonly [string, ...string[]];
const strList = (maks: number) => z.array(z.string().trim().min(1).max(80)).max(maks).default([]);

const nb = () => z.boolean().nullable().default(null);
const SkriningInput = z.object({
  usia: nb(), mobilitas: nb(), perawatanLanjutan: nb(), bantuanAdl: nb(), rawatUlang: nb(), tinggalSendiri: nb(),
}).default({ usia: null, mobilitas: null, perawatanLanjutan: null, bantuanAdl: null, rawatUlang: null, tinggalSendiri: null });

const KesiapanBelajarInput = z.object({
  pendidikan: z.string().trim().max(40).default(""),
  bahasa: z.string().trim().max(60).default(""),
  penerjemah: z.boolean().default(false),
  hambatan: strList(12),
  kesediaan: orEmpty(nilaiOf(KESEDIAAN)),
  nilai: z.string().trim().max(500).default(""),
}).default({ pendidikan: "", bahasa: "", penerjemah: false, hambatan: [], kesediaan: "", nilai: "" });

const LaceInputZ = z.object({
  darurat: z.boolean().nullable().default(null),
  komorbid: strList(20),
  kunjunganIgd: z.number().int().min(0).max(99).nullable().default(null),
}).default({ darurat: null, komorbid: [], kunjunganIgd: null });

// ── Simpan (POST /kunjungan/:id/discharge/asesmen) ────────────────────────────
export const DischargeAsesmenInput = z.object({
  tanggalRencanaKRS: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD")]).default(""),
  kondisiPulang: orEmpty(KondisiPulang),
  caregiverNama: z.string().trim().max(120).default(""),
  caregiverHubungan: orEmpty(HubunganCaregiver),
  caregiverKemampuan: orEmpty(KemampuanCaregiver),
  kebutuhanHomecare: z.boolean().default(false),
  jenisHomecare: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  kebutuhanAlatBantu: z.boolean().default(false),
  alatBantu: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  dukunganKeluarga: orEmpty(DukunganKeluarga),
  kepatuhanObatSebelumnya: orEmpty(KepatuhanObat),
  riwayatReadmisi: orEmpty(RiwayatReadmisi),
  skrining: SkriningInput,
  tujuanPulang: orEmpty(nilaiOf(TUJUAN_PULANG)),
  transportasi: orEmpty(nilaiOf(TRANSPORTASI)),
  preferensi: z.string().trim().max(1000).default(""),
  layananLanjutan: strList(20),
  kesiapanBelajar: KesiapanBelajarInput,
  lace: LaceInputZ,
  catatan: z.string().trim().max(2000).default(""),
});
export type DischargeAsesmenInput = z.infer<typeof DischargeAsesmenInput>;

export const IdParam = z.object({ id: z.string().uuid() });

// ── DTO (mirror DischargeAsesmen FE + meta pencatat) ──────────────────────────
export interface DischargeAsesmenDTO {
  tanggalRencanaKRS: string;
  kondisiPulang: string;
  caregiverNama: string;
  caregiverHubungan: string;
  caregiverKemampuan: string;
  kebutuhanHomecare: boolean;
  jenisHomecare: string[];
  kebutuhanAlatBantu: boolean;
  alatBantu: string[];
  dukunganKeluarga: string;
  kepatuhanObatSebelumnya: string;
  riwayatReadmisi: string;
  skrining: Skrining;
  tujuanPulang: string;
  transportasi: string;
  preferensi: string;
  layananLanjutan: string[];
  kesiapanBelajar: KesiapanBelajar;
  lace: LaceInput;
  catatan: string;
  /** Meta revisi terakhir (latest-wins). */
  pencatat: string;
  updatedAt: string; // ISO
}

/** GET — revisi terkini + konteks waktu untuk tenggat skrining 24 jam (PP 1 · AKP 5). */
export interface DischargeAsesmenResp {
  asesmen: DischargeAsesmenDTO | null;
  /** Instan pasien mulai dilayani di rawat inap (dilayani_at ?? waktu_kunjungan). */
  masukAt: string;
  /** Instan revisi PERTAMA asesmen (null = belum pernah) — dasar kepatuhan 24 jam. */
  pertamaAt: string | null;
}
