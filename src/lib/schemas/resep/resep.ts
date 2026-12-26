// Zod input + DTO — tab Resep Pasien (order obat ke depo Farmasi, per-kunjungan).
// 1 order = header (depo + kondisi klinis + penulis) + items[] (baris obat). Mirror FE
// ResepItem (igd/tabs/ResepPasienTab) + ResepRIItem (lib/data) + FarmasiOrder (worklist).
// Lihat medicalrecord.ResepOrder / ResepItem.

import { z } from "zod";
import type { DasarCocok } from "@/lib/alergi/cocokAlergi";
import type { EfekCocok } from "@/lib/farmasi/klinis/riwayatEfek";
import type { FungsiGinjal } from "@/lib/ginjal/fungsiGinjal";
import { KATEGORI_OBAT } from "@/lib/obat/golongan";
import { ALASAN_HENTI } from "@/lib/resep/henti";
import { PILIHAN_GANDA } from "@/lib/resep/obatGanda";
import type { JenisPenerima } from "@/lib/resep/penerima";
import type { EfekSampingObatDTO } from "@/lib/schemas/farmasi/klinis";
import type { FungsiGinjalPasienDTO } from "@/lib/schemas/ginjal/fungsiGinjal";
import { BuktiPetugas } from "@/lib/schemas/petugas/petugasPilihan";

const optStr = z.string().trim().optional().transform((v) => (v ? v : undefined));

export const KategoriObatEnum = z.enum(KATEGORI_OBAT);
export const PrioritasEnum = z.enum(["CITO", "Segera", "Rutin"]);

// ── Item input ───────────────────────────────────────────────────────────────
export const ResepItemInput = z.object({
  kodeObat: z.string().trim().max(60).default(""),
  namaObat: z.string().trim().min(1, "Nama obat wajib").max(300),
  bzaKode: optStr,                          // zat aktif KFA (bila dari Katalog Obat)
  dosis: optStr,
  dosisSekali: optStr,
  signa: optStr,
  jumlah: z.coerce.number().int().min(1).max(9999).default(1),
  rute: optStr,
  aturanPakai: optStr,
  kategori: KategoriObatEnum.default("Reguler"),
  durasiHari: z.coerce.number().int().min(0).max(365).default(1),
  keterangan: optStr,
  isHAM: z.boolean().default(false),
});
export type ResepItemInput = z.infer<typeof ResepItemInput>;

// ── Order input (POST /kunjungan/:id/resep) ───────────────────────────────────
export const ResepOrderInput = z.object({
  depoKode: z.string().trim().min(1, "Pilih depo farmasi tujuan").max(60),
  catatan: optStr,
  kondisiGinjal: optStr,
  kondisiMenyusui: optStr,
  kondisiKehamilan: optStr,
  prioritas: PrioritasEnum.default("Rutin"),
  /** Obat pulang (discharge medication) — order dari tab Pasien Pulang; Farmasi tampilkan badge khusus. */
  isObatPulang: z.boolean().default(false),
  penulisKontak: optStr,
  items: z.array(ResepItemInput).min(1, "Resep minimal berisi 1 obat"),
  ganda: z.array(z.object({ itemId: z.string().uuid(), pilihan: z.enum(PILIHAN_GANDA) })).max(50).default([]),
});
export type ResepOrderInput = z.infer<typeof ResepOrderInput>;
/** Bentuk pra-parse (field ber-default opsional) — dipakai pemanggil API/FE. */
export type ResepOrderBody = z.input<typeof ResepOrderInput>;

// ── Params batalkan order (POST /kunjungan/:id/resep/:resepId/cancel) ──────────
// `id` = kunjungan (dipakai ABAC careUnit route()), `resepId` = order yang dibatalkan.
export const ResepCancelParams = z.object({
  id: z.string().uuid("Kunjungan tidak valid"),
  resepId: z.string().uuid("Order resep tidak valid"),
});
export type ResepCancelParams = z.infer<typeof ResepCancelParams>;

export const HentiObatParams = ResepCancelParams.extend({ itemId: z.string().uuid("Obat tidak valid") });
export type HentiObatParams = z.infer<typeof HentiObatParams>;

export const HentiObatInput = z
  .object({
    alasan: z.enum(ALASAN_HENTI),
    catatan: z.string().trim().max(500, "Keterangan paling banyak 500 huruf").optional().transform((v) => v || undefined),
  })
  .refine((v) => v.alasan !== "Lainnya" || !!v.catatan, { message: "Tulis alasan penghentiannya", path: ["catatan"] });
export type HentiObatInput = z.infer<typeof HentiObatInput>;

const Hari = z.number({ message: "Isi jumlah hari" }).int("Isi jumlah hari dalam angka bulat").min(1, "Paling sedikit 1 hari").max(30, "Paling lama 30 hari");

export const LanjutObatInput = z.object({ hari: Hari });
export type LanjutObatInput = z.infer<typeof LanjutObatInput>;

const DariDokter = {
  resepItemId: z.string().uuid("Obat tidak valid"),
  sumber: z.enum(["Lisan", "Telepon"], { message: "Pilih cara instruksi diterima" }),
  dokterId: z.string().uuid("Pilih dokter yang memberi instruksi"),
  dibacaUlang: z.literal(true, { message: "Bacakan ulang instruksinya ke dokter, lalu centang" }),
};

export const InstruksiObatInput = z
  .discriminatedUnion("jenis", [
    z.object({
      ...DariDokter,
      jenis: z.literal("Henti"),
      alasan: z.enum(ALASAN_HENTI, { message: "Pilih alasannya" }),
      catatan: z.string().trim().max(500, "Keterangan paling banyak 500 huruf").optional().transform((v) => v || undefined),
    }),
    z.object({ ...DariDokter, jenis: z.literal("Lanjut"), hari: Hari }),
  ])
  .refine((v) => v.jenis !== "Henti" || v.alasan !== "Lainnya" || !!v.catatan, { message: "Tulis alasan penghentiannya", path: ["catatan"] });
export type InstruksiObatInput = z.infer<typeof InstruksiObatInput>;

export const InstruksiObatParams = z.object({ id: z.string().uuid("Kunjungan tidak valid"), instruksiId: z.string().uuid("Instruksi tidak valid") });
export type InstruksiObatParams = z.infer<typeof InstruksiObatParams>;

// ── Param order Farmasi (POST /farmasi/resep/:id/receive|telaah|dispensing · GET /:id) ─────
//  Lintas-kunjungan (penunjang berdiri-sendiri), by order id.
export const FarmasiResepIdParam = z.object({
  id: z.string().uuid("Order resep tidak valid"),
});
export type FarmasiResepIdParam = z.infer<typeof FarmasiResepIdParam>;

// ── Body telaah resep (POST /farmasi/resep/:id/telaah) ─────────────────────────
//  Pengkajian resep PMK 72/2016 (administrasi/farmasetik/klinis) → snapshot QuestionnaireResponse-
//  ready (SatuSehat). `answers` = linkId→boolean per grup (faithful Questionnaire). `lulus*` =
//  ringkasan per-aspek. result Disetujui → status "Ditelaah" · Dikembalikan → "Dikembalikan".
const TelaahGroupAnswers = z.record(z.string(), z.boolean());

export const TelaahAnswers = z.object({
  administrasi: TelaahGroupAnswers.default({}),
  farmasetik: TelaahGroupAnswers.default({}),
  klinis: TelaahGroupAnswers.default({}),
});
export type TelaahAnswers = z.infer<typeof TelaahAnswers>;

export const TelaahSubstitusiItem = z.object({
  itemId: z.string(),
  namaAsli: z.string(),
  namaGenerik: z.string(),
  alasan: optStr,
});
export type TelaahSubstitusiItem = z.infer<typeof TelaahSubstitusiItem>;

export const FarmasiTelaahInput = z.object({
  result: z.enum(["Disetujui", "Dikembalikan"]),
  alasanKembali: optStr,
  catatan: optStr,
  answers: TelaahAnswers.default({ administrasi: {}, farmasetik: {}, klinis: {} }),
  lulusAdministrasi: z.boolean().default(false),
  lulusFarmasetik: z.boolean().default(false),
  lulusKlinis: z.boolean().default(false),
  substitusi: z.array(TelaahSubstitusiItem).optional(),
  justifikasiNonFormularium: z.record(z.string(), z.string()).optional(),
  lasaKonfirmasi: z.boolean().optional(),
  alasanAlergi: z.string().trim().max(1000, "Alasan paling banyak 1.000 huruf").optional().transform((v) => v || undefined),
});
export type FarmasiTelaahInput = z.infer<typeof FarmasiTelaahInput>;
export type FarmasiTelaahBody = z.input<typeof FarmasiTelaahInput>;

export const PenerimaObat = z.discriminatedUnion("jenis", [
  z.object({ jenis: z.literal("Petugas"), bukti: BuktiPetugas }),
  z.object({ jenis: z.literal("Pasien") }),
  z.object({
    jenis: z.literal("Keluarga"),
    nama: z.string().trim().min(3, "Isi nama penerimanya").max(120),
    hubungan: z.string().trim().min(2, "Isi hubungannya dengan pasien").max(60),
  }),
]);
export type PenerimaObat = z.infer<typeof PenerimaObat>;

export const BatchObat = z.object({
  batchNo: z.string().trim().min(1, "Isi nomor batch").max(60),
  kedaluwarsa: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Isi tanggal kedaluwarsa"),
  jumlah: z.number().int().min(1).max(9999),
});

const BatchDiserahkan = BatchObat.extend({ itemId: z.string().uuid() });

export const FarmasiDispensingInput = z.object({
  edukasi: z.array(z.string()).default([]),
  semuaLabelDicetak: z.boolean().default(false),
  lasaKonfirmasi: z.boolean().optional(),
  itemIds: z.array(z.string().uuid()).min(1, "Pilih obat yang diserahkan"),
  penerima: PenerimaObat,
  batch: z.array(BatchDiserahkan).max(200).default([]),
  buktiPendamping: BuktiPetugas.optional(),
  narDoubleCheck: z.boolean().optional(),
});
export type FarmasiDispensingInput = z.infer<typeof FarmasiDispensingInput>;
export type FarmasiDispensingBody = z.input<typeof FarmasiDispensingInput>;

export interface BatchObatDTO {
  itemId: string;
  batchNo: string;
  kedaluwarsa: string | null;
  jumlah: number;
}

export interface ResepDispensingDTO {
  id: string;
  edukasi: string[];
  semuaLabelDicetak: boolean;
  lasaKonfirmasi: boolean | null;
  petugas2Nar: string | null;
  petugas2Profesi: string | null;
  narDoubleCheck: boolean | null;
  penerima: { jenis: JenisPenerima; nama: string; hubungan: string | null } | null;
  batch: BatchObatDTO[];
  apoteker: string;
  createdAt: string; // ISO
}

export interface AlergiDitelaahDTO {
  namaObat: string;
  allergen: string;
  dasar: DasarCocok;
}

export interface ResepTelaahDTO {
  id: string;
  hasil: string; // Disetujui / Dikembalikan
  alasanKembali: string | null;
  catatan: string | null;
  lulusAdministrasi: boolean;
  lulusFarmasetik: boolean;
  lulusKlinis: boolean;
  answers: TelaahAnswers;
  substitusi: TelaahSubstitusiItem[] | null;
  justifikasiNonFormularium: Record<string, string> | null;
  lasaKonfirmasi: boolean | null;
  alergi: AlergiDitelaahDTO[];
  alasanAlergi: string | null;
  fungsiGinjal: FungsiGinjal | null;
  apoteker: string;
  createdAt: string; // ISO
}

// ── Farmasi worklist query (GET /farmasi/resep) ───────────────────────────────
export const FarmasiResepQuery = z.object({
  depoKode: z.string().trim().optional(),
  status: z.string().trim().optional(),
  noRM: z.string().trim().optional(), // filter riwayat per pasien (lintas-kunjungan, semua status)
  /** "1" = worklist berjalan: order belum selesai (tanpa batas tanggal) + yang selesai/dikembalikan HARI INI (zona RS). */
  aktif: z.enum(["1"]).optional(),
});
export type FarmasiResepQuery = z.infer<typeof FarmasiResepQuery>;

// ── DTO (response) — mirror vocab FE ──────────────────────────────────────────
export interface ResepItemDTO {
  id: string;
  kodeObat: string;
  namaObat: string;
  bzaKode: string | null;
  dosis: string | null;
  dosisSekali: string | null;
  signa: string | null;
  jumlah: number;
  rute: string | null;
  aturanPakai: string | null;
  kategori: string;
  durasiHari: number;
  keterangan: string | null;
  isHAM: boolean;
  /** Snapshot harga satuan (Rp) saat order. null = belum bertarif. Biaya baris = harga × jumlah. */
  harga: number | null;
  henti: HentiObatDTO | null;
  diberikan?: boolean;
  batas: BatasObatDTO | null;
  instruksi: InstruksiObatDTO[];
}

export interface BatasObatDTO {
  sampai: string;
  otomatis: boolean;
}

export interface InstruksiObatDTO {
  id: string;
  jenis: "Henti" | "Lanjut";
  berlakuSampai: string | null;
  sumber: string;
  dokter: string;
  dokterPegawaiId: string | null;
  pencatat: string;
  pada: string;
  dikonfirmasi: string | null;
}

export interface ObatGandaDTO {
  itemId: string;
  namaObat: string;
  dosis: string | null;
  signa: string | null;
  dipesan: string;
  penulis: string;
}

export interface HentiObatDTO {
  pada: string;
  oleh: string;
  alasan: string;
  catatan: string | null;
  sebelumSerah: boolean;
}

export interface ResepOrderDTO {
  id: string;
  kunjunganId: string;
  depoKode: string | null;
  depoNama: string;
  catatan: string | null;
  kondisiGinjal: string | null;
  kondisiMenyusui: string | null;
  kondisiKehamilan: string | null;
  prioritas: string;
  status: string;
  bisaDibatalkan: boolean;
  /** Obat pulang (discharge medication) — badge khusus di worklist Farmasi. */
  isObatPulang: boolean;
  penulis: string;
  penulisKontak: string | null;
  /** TTE (Tanda Tangan Elektronik) — serial barcode + penanda tangan + waktu. null = belum/ tak ditandatangani. */
  tteToken: string | null;
  tteSignedBy: string | null;
  tteSignedAt: string | null; // ISO
  items: ResepItemDTO[];
  createdAt: string; // ISO
}

export interface AcuanObatDTO {
  satuan: string | null;
  formularium: boolean;
  lasa: boolean;
  mirip: string[];
  dosisGinjal: string | null;
}

export interface ResepItemFarmasiDTO extends ResepItemDTO {
  acuan: AcuanObatDTO | null;
  alergi: { allergen: string; dasar: DasarCocok }[];
  efekSamping: EfekCocok[];
  stok: number | null;
  sudahDiganti: number;
  sisaTroli: number;
  saranBatch: Omit<BatchObatDTO, "itemId">[];
  batchStok: Pick<BatchObatDTO, "batchNo" | "kedaluwarsa">[];
}

export interface AlergiPasienDTO {
  daftar: {
    allergen: string; kategori: string; severity: string; status: string; reactions: string[];
    zatAktif: string[]; namaZat: string[]; dikenali: boolean;
  }[];
  dinyatakanTidakAda: boolean;
}

export interface RiwayatObatPasienDTO extends AlergiPasienDTO {
  efekSamping: EfekSampingObatDTO[];
}

export interface KondisiPasienDTO extends FungsiGinjalPasienDTO {
  ruangan: string | null;
}

export interface ResepOrderFarmasiDTO extends Omit<ResepOrderDTO, "items"> {
  items: ResepItemFarmasiDTO[];
  tanggalLahir: string | null;
  jenisKelamin: string;
  kondisi: KondisiPasienDTO | null;
  alergi: AlergiPasienDTO | null;
  jenisPenerima: JenisPenerima[];
  noOrder: string;     // = noKunjungan order ref (snapshot tampil)
  noRM: string;
  namaPasien: string;
  unit: string;        // "IGD" | "Rawat Inap" | "Rawat Jalan"
  telaah: ResepTelaahDTO | null;         // telaah terbaru (null = belum ditelaah)
  dispensing: ResepDispensingDTO | null; // dispensing terbaru (null = belum diserahkan)
}
