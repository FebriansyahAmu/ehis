// Zod schema + DTO domain Kunjungan/BPJS (FLOWS §5 · BACKEND-ENCOUNTER §4.3).
// FOKUS RAWAT JALAN: unit lain di-tolak superRefine sampai didukung. Vocab = kanonik
// (mirror enum Prisma encounter/bpjs). Mapping entity→DTO ada di Service.

import { z } from "zod";
import { KELAS_RAWAT } from "@/lib/ruangan/jenisRuangan";
import { TipePenjamin } from "@/lib/schemas/patient";
import { DisposisiInput } from "@/lib/schemas/disposisi/disposisi";
import type { AreaRawat } from "@/lib/kunjungan/areaRawat";
import type { JumlahCatatan } from "@/lib/kunjungan/catatanKlinis";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";

// ── Enum (mirror prisma encounter/bpjs) ───────────────────────────────────────
export const KunjunganUnit = z.enum(["IGD", "RawatJalan", "RawatInap"]);
export const KunjunganStatus = z.enum([
  "Registered", "Queued", "InService", "Completed", "Closed", "Billed", "Claimed", "Cancelled",
]);
export const SumberRujukan = z.enum(["RujukanMasuk", "KontrolPascaRanap", "RujukanIGD"]);
export const AsalRujukan = z.enum(["Faskes1", "Faskes2"]);
export const JenisPelayananSep = z.enum(["RawatInap", "RawatJalan"]);
export const TujuanKunjungan = z.enum(["Normal", "Prosedur", "KonsulDokter"]);
export const LakaLantas = z.enum(["BKLL", "KLL_BKK", "KLL_KK", "KK"]);
export const KelasRawat = z.enum(KELAS_RAWAT);

const ISO_DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");
const HHMM = z.string().regex(/^\d{2}:\d{2}$/, "Format jam harus HH:MM");

// ── Sub-objek BPJS ────────────────────────────────────────────────────────────
export const RujukanInput = z.object({
  sumber: SumberRujukan.default("RujukanMasuk"),
  asalRujukan: AsalRujukan.default("Faskes1"),
  noRujukan: z.string().trim().min(1).max(40),
  tglRujukan: ISO_DATE.optional(),
  ppkRujukan: z.string().trim().max(20).optional(),
  diagnosaKode: z.string().trim().max(10).optional(), // ICD-10
  diagnosaNama: z.string().trim().max(200).optional(),
  poliTujuan: z.string().trim().max(80).optional(),
  noSepAsal: z.string().trim().max(40).optional(),
});

export const SepInput = z.object({
  ppkPelayanan: z.string().trim().min(1).max(20),
  /** No. Kartu hasil verifikasi kepesertaan di loket (sumber No. Kartu SEP). */
  noKartu: z.string().trim().max(40).optional(),
  jnsPelayanan: JenisPelayananSep.default("RawatJalan"),
  klsRawatHak: z.enum(["1", "2", "3"]).optional(),
  noMr: z.string().trim().max(40).optional(),
  // Naik kelas
  naikKelas: z.boolean().default(false),
  klsRawatNaik: z.string().trim().max(20).optional(),
  pembiayaan: z.string().trim().max(20).optional(),
  penanggungJawab: z.string().trim().max(120).optional(),
  // Tujuan kunjungan & prosedur (RJ)
  tujuanKunj: TujuanKunjungan.default("Normal"),
  flagProcedure: z.enum(["0", "1"]).optional(),
  kdPenunjang: z.string().trim().max(20).optional(),
  assesmentPel: z.string().trim().max(20).optional(),
  poliEksekutif: z.boolean().default(false),
  dpjpLayan: z.string().trim().max(40).optional(),
  poliTujuan: z.string().trim().max(80).optional(),
  diagAwal: z.string().trim().max(10).optional(), // ICD-10
  // Jaminan kecelakaan
  lakaLantas: LakaLantas.default("BKLL"),
  noLp: z.string().trim().max(60).optional(),
  tglKejadian: ISO_DATE.optional(),
  keteranganLaka: z.string().trim().max(300).optional(),
  suplesi: z.boolean().default(false),
  noSepSuplesi: z.string().trim().max(40).optional(),
  cob: z.boolean().default(false),
  katarak: z.boolean().default(false),
  skdpNoSurat: z.string().trim().max(40).optional(),
  skdpKodeDpjp: z.string().trim().max(40).optional(),
  noTelp: z.string().trim().max(20).optional(),
  catatan: z.string().trim().max(500).optional(),
  user: z.string().trim().max(80).optional(), // operator loket → SEP.userPembuat
});

// ── Link rujukan BPJS (POST /kunjungan/:id/rujukan-bpjs) ───────────────────────
// Tautkan/ganti rujukan pada kunjungan yang SUDAH ada (tab Surat Rujukan — gerbang B).
// Reuse RujukanInput; `syncSep=true` → SEP aktif (bila ada) di-set rujukanId + diagAwal =
// diagnosa rujukan, agar SEP TETAP SESUAI rujukan & diagnosa. Primitif tunggal, dua gerbang.
export const LinkRujukanInput = RujukanInput.extend({
  syncSep: z.boolean().default(true),
});
export type LinkRujukanInput = z.infer<typeof LinkRujukanInput>;

// ── Register kunjungan (POST /kunjungan) ──────────────────────────────────────
export const RegisterKunjunganInput = z
  .object({
    patientId: z.string().uuid("patientId tidak valid"),
    unit: KunjunganUnit,
    tanggal: ISO_DATE,
    jam: HHMM.optional(),
    poli: z.string().trim().max(80).optional(),
    triaseLevel: z.number().int().min(1).max(4).optional(), // IGD prioritas P1..P4
    /** IGD — tautkan triase PRA-PENDAFTARAN (medicalrecord.triase tanpa kunjungan); level ikut triase. */
    triaseId: z.string().uuid("triaseId tidak valid").optional(),
    kodebooking: z.string().trim().regex(/^[A-Z0-9]{8,32}$/, "Kode booking tidak valid").optional(),
    dpjpId: z.string().uuid().optional(), // DPJP master (Dokter id, bukan nama bebas)
    ruanganId: z.string().uuid().optional(), // ruangan layanan (master Location) — IGD bay / RI bangsal
    kelas: KelasRawat.optional(), // RI — kelas KAMAR (placement fisik; ikut ruangan)
    kelasHak: KelasRawat.optional(), // RI — hak kelas (basis tagihan saat TITIPAN); snapshot penjamin
    titipan: z.boolean().optional(), // RI — pasien titipan (kamar ≠ hak kelas; mis. hak penuh)
    titipanAlasan: z.string().trim().max(200).optional(),
    bedId: z.string().uuid().optional(), // RI — bed di-reserve saat daftar (master Bed)
    keluhan: z.string().trim().max(1000).optional(),
    caraMasuk: z.string().trim().max(60).optional(),
    penjaminId: z.string().uuid().optional(), // pilih penjamin pasien; default primer
    penjaminTipe: TipePenjamin,
    // Paket Layanan terpilih (RJ) — master.PaketLayanan id. Billing proyeksikan 1 charge bundel.
    paketId: z.string().uuid().optional(),
    // No. Kartu BPJS terverifikasi di loket — dikirim terpisah dari SEP agar penjamin tetap
    // tersimpan walau penerbitan SEP ditangguhkan ("buat SEP nanti").
    noKartu: z.string().trim().max(40).optional(),
    // Non-BPJS (Asuransi/Jamkesda) — nama penjamin + No. polis (BPJS TK: No. KPJ) → jaminan pasien.
    penjaminNama: z.string().trim().max(120).optional(),
    noPolis: z.string().trim().max(40).optional(),
    rujukan: RujukanInput.optional(),
    sep: SepInput.optional(),
    // Tetap daftarkan walau SEP DITOLAK BPJS (data tak lengkap / peserta non-aktif): kunjungan
    // dibuat, SEP DITANGGUHKAN (bukan rollback). Default false → SEP gagal = batalkan pendaftaran
    // (operator pilih "Tetap daftarkan" / "Revisi" di review). Lihat KunjunganDTO.sepError.
    forceSep: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    const isBpjs = v.penjaminTipe === "BPJS_Non_PBI" || v.penjaminTipe === "BPJS_PBI";
    // SEP OPSIONAL saat pendaftaran: dapat ditangguhkan ("buat SEP nanti"). Bila `sep` dikirim,
    // sub-skema SepInput memvalidasi kelengkapannya; bila tidak, kunjungan tetap terdaftar.
    if (v.unit === "RawatJalan") {
      if (!v.poli) ctx.addIssue({ code: "custom", path: ["poli"], message: "Poli tujuan wajib untuk Rawat Jalan" });
      // Rujukan wajib untuk BPJS RJ (dasar rujukan tetap dicatat walau SEP ditangguhkan).
      if (isBpjs && !v.rujukan) ctx.addIssue({ code: "custom", path: ["rujukan"], message: "Rujukan wajib untuk BPJS Rawat Jalan" });
    }
    // IGD = kegawatdaruratan: triase opsional di loket; rujukan TIDAK wajib (emergency).
    if (v.kodebooking && v.unit !== "RawatJalan") {
      ctx.addIssue({ code: "custom", path: ["kodebooking"], message: "Antrean hanya untuk kunjungan Rawat Jalan" });
    }
    if (v.triaseId && v.unit !== "IGD") {
      ctx.addIssue({ code: "custom", path: ["triaseId"], message: "Tautan triase hanya untuk kunjungan IGD" });
    }
  });

// ── Ganti penjamin kunjungan (POST /kunjungan/:id/penjamin) ───────────────────
// Ubah penjamin pada kunjungan yang SUDAH ada + (BPJS) terbitkan/ganti SEP. Field
// turunan-kunjungan (unit/tanggal/dpjp/poli/kelasHak/diagAwal) DIRESOLUSI server dari
// kunjungan — bukan dikirim FE. `sep`/`rujukan` = kontrak sama dgn pendaftaran.
export const ChangePenjaminInput = z
  .object({
    penjaminTipe: TipePenjamin,
    /** BPJS: terbitkan SEP sekarang (butuh `sep`). false → ganti penjamin saja. */
    issueSep: z.boolean().default(false),
    /** No. Kartu hasil verifikasi kepesertaan (BPJS). */
    noKartu: z.string().trim().max(40).optional(),
    rujukan: RujukanInput.optional(), // RJ BPJS
    sep: SepInput.optional(),
    forceSep: z.boolean().optional(), // tetap simpan walau SEP ditolak (SEP ditangguhkan)
    // Non-BPJS (Asuransi/Jamkesda) — detail penjamin opsional utk persist ke jaminan pasien.
    penjaminNama: z.string().trim().max(120).optional(),
    penjaminNomor: z.string().trim().max(40).optional(),
    noPolis: z.string().trim().max(40).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.issueSep && !v.sep) {
      ctx.addIssue({ code: "custom", path: ["sep"], message: "Data SEP wajib saat menerbitkan SEP" });
    }
  });

// ── Set/ganti Paket Layanan kunjungan (POST /kunjungan/:id/paket) ─────────────
// Pilih/ganti/lepas paket pada kunjungan yang SUDAH ada (tab "Ubah Paket"). Persist
// `kunjungan.paketLayananId` → billing memproyeksikan charge bundel (parallel modal pendaftaran).
export const SetPaketInput = z.object({
  /** master.PaketLayanan id, atau null untuk melepas paket. */
  paketId: z.string().uuid("paketId tidak valid").nullable(),
});
export type SetPaketInput = z.infer<typeof SetPaketInput>;

// ── Worklist (GET /kunjungan) ─────────────────────────────────────────────────
export const WorklistQuery = z.object({
  unit: KunjunganUnit.optional(),
  status: z.string().trim().optional(), // comma-separated → di-split Service
  /** Filter per pasien → timeline/Riwayat (patientId ada → semua status, bukan cuma aktif). */
  patientId: z.string().uuid().optional(),
  /** Filter periode by waktuKunjungan (inklusif, tanggal-saja "YYYY-MM-DD"). */
  dari: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal 'dari' tidak valid").optional(),
  sampai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal 'sampai' tidak valid").optional(),
  hari: z.enum(["ini", "sebelumnya"]).optional(),
  belumDiadmisi: z.literal("1").optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
}).refine(({ hari, dari, sampai }) => !hari || (!dari && !sampai), {
  path: ["hari"],
  message: "Pilih hari atau rentang tanggal, bukan keduanya",
});

export const IdParam = z.object({ id: z.string().uuid("ID tidak valid") });

// ── Transisi status (PATCH /kunjungan/:id/status) ─────────────────────────────
// State machine worklist RJ. callState (Idle/Dipanggil) = sub-state, tak ubah status puncak.
//   Registered ─call→ Queued/Dipanggil ─receive→ InService ─complete→ Completed
//   Completed ─reopen→ InService
export const KunjunganActionName = z.enum([
  "checkIn", "call", "recall", "receive", "complete", "cancel", "reopen",
]);
export const AksiStatus = KunjunganActionName.exclude(["cancel"]);
export const TransitionInput = z
  .object({
    action: AksiStatus,
    /** Optimistic concurrency — bila dikirim, ditolak (409) saat version sudah berubah. */
    expectedVersion: z.number().int().nonnegative().optional(),
    /** Bed yang ditempati saat `receive` (IGD). Bila ada → buat alokasi Occupied + set Kunjungan.bedId. */
    bedId: z.string().uuid().optional(),
    /** Waktu selesai efektif (DateTimePicker "YYYY-MM-DDTHH:mm") — `complete`/re-complete. Default now. */
    waktuSelesai: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, "Waktu selesai tidak valid").optional(),
    /** Disploisi (outcome) — WAJIB saat `complete`; ditulis atomik bersama kunci lifecycle. */
    disposisi: DisposisiInput.optional(),
    /** Alasan batal-selesai (medico-legal) — opsional saat `reopen`. */
    alasanReopen: z.string().max(2000).optional(),
    /**
     * Batal-selesai "perbaikan menyeluruh": kosongkan `selesaiAt` (tgl keluar) agar tanggal
     * keluar BARU dipilih saat penyelesaian ulang. `selesaiPertamaAt` (jejak audit) tetap.
     * Absen/false = "perbaikan pengimputan" (tgl keluar dipertahankan). Hanya berlaku `reopen`.
     */
    resetSelesai: z.boolean().optional(),
    /**
     * `reopen` kunjungan yang klaim E-Klaim-nya sudah Final/Terkirim (EG-25): wajib true — pengguna
     * menyatakan tim klaim sudah diberi tahu. Tanpa ini Service menolak (FORBIDDEN_STATE + details.klaimTerkait).
     */
    konfirmasiKlaim: z.boolean().optional(),
  });
  // Catatan: "disposisi wajib saat complete" ditegakkan di Service (DB-state-aware) — sebab
  // penyelesaian ULANG pasca "batal selesai — perbaikan pengimputan" me-relock TANPA disposisi
  // baru (disposisi terakhir tetap berlaku), sesuatu yang tak bisa dibedakan di level schema.

// ── Batalkan Kunjungan (POST /kunjungan/:id/batalkan) ─────────────────────────
export const CancelKunjunganInput = z.object({
  /** Alasan pembatalan (medico-legal) — wajib, disimpan di `kunjungan.alasanBatal`. */
  alasan: z.string().trim().min(5, "Alasan minimal 5 karakter").max(2000),
  /** Optimistic concurrency — bila dikirim, ditolak (409) saat version sudah berubah. */
  expectedVersion: z.number().int().nonnegative().optional(),
});

// ── Tipe inferensi ─────────────────────────────────────────────────────────---
export type CancelKunjunganInput = z.infer<typeof CancelKunjunganInput>;
export type RegisterKunjunganInput = z.infer<typeof RegisterKunjunganInput>;
export type ChangePenjaminInput = z.infer<typeof ChangePenjaminInput>;
export type RujukanInput = z.infer<typeof RujukanInput>;
export type SepInput = z.infer<typeof SepInput>;
export type WorklistQuery = z.infer<typeof WorklistQuery>;
export type KunjunganActionName = z.infer<typeof KunjunganActionName>;
export type AksiStatus = z.infer<typeof AksiStatus>;
export type TransitionInput = z.infer<typeof TransitionInput>;

// ── DTO output ────────────────────────────────────────────────────────────────

/** Kelayakan pembatalan kunjungan (GET /kunjungan/:id/batalkan). */
export interface CancelEligibilityDTO {
  kunjunganId: string;
  status: string;
  version: number;
  /** true = status masih transisional (Registered/Queued/InService). */
  statusCancelable: boolean;
  /** Rincian jumlah aktivitas klinis per kategori (0 semua = kunjungan masih bersih). */
  activity: JumlahCatatan;
  uangDiterima: number;
  halangan: string[];
  cancelable: boolean;
}

export interface RujukanDTO {
  id: string;
  sumber: string;
  asalRujukan: string;
  noRujukan: string;
  tglRujukan: string | null; // ISO date
  ppkRujukan: string | null;
  diagnosaKode: string | null;
  diagnosaNama: string | null;
  poliTujuan: string | null;
  noSepAsal: string | null;
}

// SEP = dokumen klaim → `noKartu` ditampilkan penuh untuk cetak (RBAC bpjs.sep:read).
export interface SepDTO {
  id: string;
  status: string;
  noSep: string | null;
  noKartu: string;
  tglSep: string; // ISO date
  ppkPelayanan: string;
  jnsPelayanan: string;
  klsRawatHak: string | null;
  noMr: string | null;
  naikKelas: boolean;
  klsRawatNaik: string | null;
  pembiayaan: string | null; // naik kelas: 1 Pribadi · 2 Pemberi kerja · 3 Asuransi tambahan
  penanggungJawab: string | null;
  tujuanKunj: string;
  poliTujuan: string | null;
  diagAwal: string | null;
  poliEksekutif: boolean;
  dpjpLayan: string | null;
  lakaLantas: string;
  penjamin: string | null; // badan penjamin kecelakaan ("1" JR · "2" BPJS TK · "1,2")
  noLp: string | null;
  tglKejadian: string | null; // ISO date
  suplesi: boolean;
  noSepSuplesi: string | null;
  cob: boolean;
  katarak: boolean;
  skdpNoSurat: string | null;
  noTelp: string | null;
  catatan: string | null;
  userPembuat: string | null;
  version: number; // optimistic concurrency — PATCH /kunjungan/:id/sep
  createdAt: string;
  updatedAt: string;
}

// Item worklist (ringan) — SEP cuma ringkasan (badge), rujukan tak dimuat.
export interface KunjunganListItemDTO {
  id: string;
  noKunjungan: string;
  unit: string;
  areaRawat: AreaRawat;
  status: string;
  waktuKunjungan: string; // ISO datetime
  poli: string | null;
  dpjpId: string | null;
  dpjpNama: string | null;
  ruanganId: string | null;
  ruanganNama: string | null;
  kelas: string | null;
  kelasHak: string | null; // RI — hak kelas (basis tagihan titipan)
  titipan: boolean; // RI — pasien titipan (kamar ≠ hak kelas)
  triaseLevel: number | null;
  callState: "Idle" | "Dipanggil" | null;
  recallCount: number;
  nomorAntrean: string | null;
  statusAntrean: StatusAntrean | null;
  penjaminTipe: string;
  penjaminId: string | null;
  keluhan: string | null;
  diagnosaMasuk: string | null;
  kodeIcdMasuk: string | null;
  pasien: { id: string; noRm: string; nama: string; gender: "L" | "P"; tanggalLahir: string | null };
  sep: { id: string; noSep: string | null; status: string } | null;
  selesaiAt: string | null; // ISO — waktu selesai efektif (worklist "Selesai hari ini")
  version: number;
  createdAt: string;
}

export interface KunjunganDTO {
  id: string;
  noKunjungan: string;
  noPendaftaran: string | null;
  unit: string;
  areaRawat: AreaRawat;
  status: string;
  waktuKunjungan: string; // ISO datetime
  poli: string | null;
  dpjpId: string | null;
  ruanganId: string | null;
  kelas: string | null;
  kelasHak: string | null; // RI — hak kelas (basis tagihan titipan)
  titipan: boolean; // RI — pasien titipan (kamar ≠ hak kelas)
  titipanAlasan: string | null;
  triaseLevel: number | null;
  caraMasuk: string | null;
  caraDatang: string | null;
  asalMasuk: string | null;
  callState: "Idle" | "Dipanggil" | null;
  recallCount: number;
  nomorAntrean: string | null;
  statusAntrean: StatusAntrean | null;
  kodebooking: string | null;
  antreanFarmasi: { nomor: string | null } | null;
  keluhan: string | null;
  diagnosaMasuk: string | null;
  kodeIcdMasuk: string | null;
  penjaminTipe: string;
  penjaminId: string | null;
  /** Paket Layanan terpilih (RJ) — master.PaketLayanan id. Null = tanpa paket. Billing proyeksikan charge. */
  paketLayananId: string | null;
  pasien: { id: string; noRm: string; nama: string; gender: "L" | "P"; tanggalLahir: string | null };
  rujukan: RujukanDTO | null;
  sep: SepDTO | null;
  // SEP DITOLAK BPJS tapi kunjungan tetap didaftarkan (forceSep). Null = SEP terbit / tak diminta /
  // ditangguhkan manual. Terisi → tampilkan peringatan "SEP gagal, terbitkan ulang nanti".
  sepError: { code: string; message: string; field?: string } | null;
  // Transien — hanya di jawaban `complete` kunjungan RI: hasil kiriman OTOMATIS tanggal pulang ke SEP.
  sepPulang?: { status: "terkirim" | "gagal" | "dilewati"; pesan: string | null; tglPulang?: string | null };
  // ── Finalize / lock (Selesaikan Kunjungan) ──
  lockedAt: string | null; // ISO — terisi = rekam medis terkunci (Completed)
  menungguAdmisi: boolean;
  pernahIntensif?: boolean;
  selesaiAt: string | null; // ISO — waktu selesai efektif
  selesaiPertamaAt: string | null; // ISO — waktu selesai pertama (audit)
  disposisi: string | null; // jenis disposisi terbaru
  alasanReopen: string | null; // alasan batal-selesai terakhir
  dilayaniAt: string | null;
  version: number;
  createdAt: string;
}
