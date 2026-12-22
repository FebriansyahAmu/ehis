// Zod input + DTO — tab Order Radiologi (order pemeriksaan rad ke unit Radiologi, per-kunjungan).
// 1 order = header (rad tujuan + prioritas + klinis/indikasi + penulis) + items[] (baris pemeriksaan).
// Mirror FE OrderRadTab + alur LabOrder. Lihat medicalrecord.RadOrder / RadOrderItem. Selaras
// schemas/lab/labOrder.ts. `modalitas` = method FHIR snapshot (XR/CT/MR/RF/US/MG/DXA/NM).

import { z } from "zod";

const optStr = z.string().trim().optional().transform((v) => (v ? v : undefined));

export const PrioritasRadEnum = z.enum(["CITO", "Segera", "Rutin"]);

// ── Item input ───────────────────────────────────────────────────────────────
export const RadItemInput = z.object({
  radCatalogId: z.string().uuid().optional(),  // katalog master.RadCatalog (null = ad-hoc/manual)
  kode: z.string().trim().max(60).default(""),
  nama: z.string().trim().min(1, "Nama pemeriksaan wajib").max(300),
  modalitas: z.string().trim().max(20).default(""), // method FHIR (XR/CT/…)
  region: z.string().trim().max(60).default(""),
  waktuTunggu: optStr,
  persiapan: optStr,
  harga: z.coerce.number().int().min(0).max(2_000_000_000).nullish(), // snapshot tarif saat order
});
export type RadItemInput = z.infer<typeof RadItemInput>;

// ── Order input (POST /kunjungan/:id/rad) ─────────────────────────────────────
export const RadOrderInput = z.object({
  radKode: optStr,                            // Location.kode kategori Radiologi (opsional)
  radNama: z.string().trim().min(1, "Unit Radiologi wajib").max(120),
  catatan: optStr,                            // klinis & indikasi
  prioritas: PrioritasRadEnum.default("Rutin"),
  penulis: optStr,                            // kosong → default nama actor (server)
  penulisKontak: optStr,
  items: z.array(RadItemInput).min(1, "Order minimal berisi 1 pemeriksaan"),
});
export type RadOrderInput = z.infer<typeof RadOrderInput>;
/** Bentuk pra-parse (field ber-default opsional) — dipakai pemanggil API/FE. */
export type RadOrderBody = z.input<typeof RadOrderInput>;

// ── Params batalkan order (POST /kunjungan/:id/rad/:radId/cancel) ─────────────
// `id` = kunjungan (dipakai ABAC careUnit route()), `radId` = order yang dibatalkan.
export const RadCancelParams = z.object({
  id: z.string().uuid("Kunjungan tidak valid"),
  radId: z.string().uuid("Order radiologi tidak valid"),
});
export type RadCancelParams = z.infer<typeof RadCancelParams>;

// ── Param order Rad (GET/POST /rad/orders/:id[/receive]) ──────────────────────
// Lintas-kunjungan (penunjang berdiri-sendiri), by order id.
export const RadOrderIdParam = z.object({
  id: z.string().uuid("Order radiologi tidak valid"),
});
export type RadOrderIdParam = z.infer<typeof RadOrderIdParam>;

// ── Verifikasi identitas (POST /rad/orders/:id/verifikasi) — SKP 1: minimal 2 penanda ─────────
export const PENANDA_IDENTITAS = ["nama", "tglLahir", "noRm"] as const;
export type PenandaIdentitas = (typeof PENANDA_IDENTITAS)[number];

/** Nama wajib dicocokkan + minimal satu penanda lain (tanggal lahir / No. RM). */
export function penandaCukup(p: readonly PenandaIdentitas[]): boolean {
  return p.includes("nama") && (p.includes("tglLahir") || p.includes("noRm"));
}

export const VerifikasiIdentitasInput = z.object({
  penanda: z
    .array(z.enum(PENANDA_IDENTITAS))
    .transform((p) => PENANDA_IDENTITAS.filter((x) => p.includes(x)))
    .refine(penandaCukup, "Cocokkan nama dan minimal satu penanda lain (tanggal lahir atau No. RM)"),
});
export type VerifikasiIdentitasInput = z.infer<typeof VerifikasiIdentitasInput>;

export interface RadVerifikasiDTO {
  at: string; // ISO
  oleh: string;
  penanda: PenandaIdentitas[];
}

// ── Rad worklist query (GET /rad/orders) ──────────────────────────────────────
export const RadWorklistQuery = z.object({
  radKode: z.string().trim().optional(),
  status: z.string().trim().optional(),
  noRM: z.string().trim().optional(), // filter riwayat per pasien (lintas-kunjungan, semua status)
  /** "1" = worklist berjalan: order belum selesai (tanpa batas tanggal) + yang selesai HARI INI (zona RS). */
  aktif: z.enum(["1"]).optional(),
});
export type RadWorklistQuery = z.infer<typeof RadWorklistQuery>;

// ── DTO (response) — mirror vocab FE ──────────────────────────────────────────
export interface RadOrderItemDTO {
  id: string;
  radCatalogId: string | null;
  kode: string;
  nama: string;
  modalitas: string;   // method FHIR snapshot
  region: string;
  waktuTunggu: string | null;
  persiapan: string | null;
  harga: number | null;
  /** Accession Number (ACSN) — dibangkitkan server saat order, null hanya utk data sangat lama. */
  acsn: string | null;
}

export interface RadOrderDTO {
  id: string;
  kunjunganId: string;
  radKode: string | null;
  radNama: string;
  catatan: string | null;
  prioritas: string;
  status: string;
  penulis: string;
  penulisKontak: string | null;
  /** Identitas pasien sudah dicocokkan petugas Radiologi (SKP 1) — null = belum. */
  verifikasi: RadVerifikasiDTO | null;
  items: RadOrderItemDTO[];
  createdAt: string; // ISO
}

/** Roster petugas Radiologi (SDM Assignment ke Location Radiologi) — cek penerima/radiografer/radiolog
 *  & sumber dropdown validator. GET /rad/orders/:id/petugas. */
export interface RadPetugasDTO {
  pegawaiId: string;
  namaTampil: string;
  profesi: string | null;
}

/** Ringkasan akuisisi terbaru order (rad_akuisisi append-only, latest wins) — untuk worklist. */
export interface RadAkuisisiRingkasDTO {
  /** Akuisisi terakhir dicatat (ISO). */
  at: string;
  /** Nama radiografer pelaksana (bisa > 1). */
  radiografer: string[];
}

/** Ringkasan ekspertise terbaru order (rad_result append-only, latest wins) — untuk worklist:
 *  waktu layanan (TAT) order → laporan dirilis, dan penanda temuan kritis. Tanpa isi laporan. */
export interface RadHasilRingkasDTO {
  /** Ekspertise terakhir disimpan (ISO). */
  at: string;
  radiolog: string;
  /** Laporan diterbitkan & dirilis (ISO) — null = masih draf. */
  validatedAt: string | null;
  /** Jumlah temuan kritis pada laporan. */
  kritis: number;
  /** Temuan kritis yang belum dikonfirmasi ke dokter pengirim. */
  kritisBelumKonfirmasi: number;
}

/** Order untuk worklist Rad — header + pasien (join kunjungan) + items. */
export interface RadOrderWorklistDTO extends RadOrderDTO {
  /** Akuisisi terbaru (null = belum dicatat; pencatatan akuisisi opsional). */
  akuisisi: RadAkuisisiRingkasDTO | null;
  /** Ekspertise terbaru (null = belum ada draf/laporan). */
  hasil: RadHasilRingkasDTO | null;
  noOrder: string;     // = noKunjungan order ref (snapshot tampil)
  noRM: string;
  namaPasien: string;
  tanggalLahir: string | null; // ISO date (FE hitung usia)
  gender: "L" | "P";
  unit: string;        // "IGD" | "Rawat Inap" | "Rawat Jalan"
}

/** Acuan dosis pemeriksaan (DRL) dari Katalog Radiologi — satuan mengikuti isian akuisisi. */
export interface RadDrlDTO {
  ctdiVol: number | null;      // mGy
  dlp: number | null;          // mGy·cm
  dap: number | null;          // mGy·cm²
  waktuFluoro: number | null;  // detik
  doseEntrance: number | null; // mGy
}

/** Acuan Katalog Radiologi untuk satu pemeriksaan order: kerangka laporan, kontras, persiapan, DRL. */
export interface RadAcuanDTO {
  itemId: string;
  nama: string;
  /** Kerangka bagian Temuan ("" = katalog tidak punya). */
  temuan: string;
  /** null = pemeriksaan tanpa kontras. */
  kontras: { jenis: string; dosisMl: number | null; premedikasiBilaAlergi: boolean; catatan: string | null } | null;
  kontraindikasi: string[];
  instruksiPasien: string | null;
  drl: RadDrlDTO | null;
}

/** Detail satu order (GET /rad/orders/:id) = baris worklist + acuan katalog per pemeriksaan. */
export interface RadOrderDetailDTO extends RadOrderWorklistDTO {
  acuan: RadAcuanDTO[];
}
