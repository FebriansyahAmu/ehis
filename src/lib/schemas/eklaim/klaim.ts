// Kontrak DTO modul E-Klaim (BFF /api/v1/eklaim/*) — docs/EKLAIM-WS-CONTRACTS.md §5 (C-A01–C-A22) & §7 (C-SM).
//
// Saat ini HANYA TIPE: backend belum dibangun, tampilan memakai data contoh (src/lib/eklaim/dataContoh)
// lewat klien src/lib/api/eklaim. Skema Zod ditambahkan bersama route BFF (slice konektor) — bentuk
// DTO di sini yang menjadi acuannya, sehingga tampilan tidak berubah saat sumbernya diganti.
//
// Aturan DTO (EKL-R9, C-A konvensi):
//   • tanpa NIK, tanpa No. Kartu mentah (selalu termasker), tanpa isi payload E-Klaim mentah;
//   • nominal = rupiah bulat (number Int), bukan float/sen;
//   • waktu = ISO instan; tanggal kalender = "YYYY-MM-DD"; bulan layanan = "YYYY-MM".
//
// Dua dimensi status yang TIDAK dicampur (C-SM): `tahap` = pipeline E-Klaim yang dikendalikan EHIS,
// `statusBpjs` = hasil verifikasi dari luar (null sampai klaim terkirim).

// ── Tahap & status ──────────────────────────────────────────

export const KLAIM_TAHAP = [
  "Draft",
  "IdrgGrouped",
  "IdrgFinal",
  "InacbgKoding",
  "InacbgGrouped",
  "InacbgFinal",
  "Final",
  "Terkirim",
] as const;
export type KlaimTahap = (typeof KLAIM_TAHAP)[number];

export const STATUS_BPJS = ["BelumDiverifikasi", "Layak", "Pending", "TidakLayak", "Dispute", "Dibayar"] as const;
export type StatusBpjs = (typeof STATUS_BPJS)[number];

/** `jenis_rawat` E-Klaim: 1 = rawat inap, 2 = rawat jalan (IGD pulang termasuk RJ). */
export type JenisRawat = "RI" | "RJ";
export type UnitKunjungan = "IGD" | "RawatJalan" | "RawatInap";
/** Hak kelas peserta (`kelas_rawat` 1/2/3). */
export type KelasHak = "1" | "2" | "3";
/** Mode konektor (env `EKLAIM_MODE`): dev = instance E-Klaim uji. */
export type ModeKonektor = "mock" | "dev" | "prod";

// ── Bagian bersama ──────────────────────────────────────────

export interface PasienRingkasDTO {
  id: string;
  nama: string;
  noRm: string;
  gender: "L" | "P";
  /** null bila tanggal lahir kosong di EHIS (klaim diblokir — EG-13). */
  tanggalLahir: string | null;
  umurTahun: number | null;
  /** No. Kartu JKN termasker, mis. "0001•••••7891". */
  noKartuMasked: string;
}

/**
 * Encounter SATUSEHAT satu kunjungan (epik E1, gerbang EKL-FR-F3). Klaim JKN wajib bersumber dari RME
 * yang terkirim ke SATUSEHAT — Encounter.id inilah penautnya. null = belum terkirim.
 */
export interface EncounterSatusehatDTO {
  /** Encounter.id di SATUSEHAT (UUID). */
  id: string | null;
  status: "terkirim" | "belum";
  terkirimAt: string | null;
}

/** Anggota episode klaim (C-D08): IGD yang lanjut rawat inap = 2 kunjungan, 1 SEP. */
export interface EpisodeKunjunganDTO {
  kunjunganId: string;
  unit: UnitKunjungan;
  peran: "utama" | "pra_admisi";
  masukAt: string;
  keluarAt: string | null;
  ruangan: string | null;
  encounter: EncounterSatusehatDTO;
}

/** Tenggat pengajuan per bulan layanan (EG-27 — angka pasti menunggu PRD Q-E13). */
export interface TenggatDTO {
  bulanLayanan: string;
  /** Batas pengajuan klaim bulan layanan ini (bawaan: tanggal 10 bulan berikutnya). */
  batasAjuan: string;
  /** Klaim kedaluwarsa (bawaan: 6 bulan sesudah pelayanan). */
  kedaluwarsa: string;
}

// ── Kesiapan (gerbang EKL-FR-F1/F2/F3) ──────────────────────

export type SyaratKode =
  | "sep_terbit"
  | "kunjungan_selesai"
  | "invoice_final"
  | "identitas_pasien"
  | "nik_koder"
  | "sitb"
  | "resume_tte"
  | "nik_dukcapil"
  | "encounter_satusehat"
  | "ventilator";

export type SyaratStatus = "lolos" | "kurang" | "peringatan" | "tidak_berlaku";

export interface SyaratDTO {
  kode: SyaratKode;
  status: SyaratStatus;
  /** Penjelasan kondisi saat ini, mis. "Invoice masih Draft". */
  keterangan: string;
  /** Aksi yang dihalangi bila syarat kurang. */
  menghalangi: "buat_klaim" | "final_klaim";
  /** Halaman EHIS tempat memperbaiki (null bila di luar EHIS). */
  tautan: string | null;
}

export interface KesiapanDTO {
  /** Semua syarat `menghalangi=buat_klaim` lolos. */
  bisaDibuat: boolean;
  /** Semua syarat lolos/tidak berlaku (gerbang SEB dihitung bila sudah wajib). */
  bisaFinal: boolean;
  /**
   * Gerbang SEB "No RME, No Claim" per bulan layanan (EKL-FR-F3): sebelum tanggal wajib hanya
   * peringatan; sesudahnya memblokir final.
   */
  gerbangSeb: "peringatan" | "wajib";
  syarat: SyaratDTO[];
}

// ── Galat E-Klaim (C-E1) ────────────────────────────────────

export type KelasGalat =
  | "konfigurasi"
  | "transport"
  | "duplikat"
  | "data"
  | "tahap"
  | "grouping"
  | "program"
  | "koding_inacbg"
  | "lain";

export interface GalatEklaimDTO {
  /** Kode galat E-Klaim, mis. "E2006". */
  kode: string;
  pesan: string;
  kelas: KelasGalat;
  method: string;
  at: string;
}

// ── Kandidat (C-A01) ────────────────────────────────────────

export interface KandidatDTO {
  /** Kunjungan utama episode (RI bila IGD lanjut dirawat). */
  kunjunganId: string;
  noSep: string;
  pasien: PasienRingkasDTO;
  jenisRawat: JenisRawat;
  episode: EpisodeKunjunganDTO[];
  masukAt: string;
  pulangAt: string | null;
  dpjp: string | null;
  kelasHak: KelasHak;
  /** Total bruto invoice episode (sebelum diskon pasien). */
  tarifRsBruto: number;
  kesiapan: KesiapanDTO;
  tenggat: TenggatDTO;
}

export interface KandidatQuery {
  q?: string;
  kesiapan?: "semua" | "siap" | "belum";
  jenisRawat?: JenisRawat | "semua";
  kunjunganId?: string;
  /** Bulan layanan "YYYY-MM" — disaring di server (tanpa = SEP terbaru, dibatasi). */
  bulan?: string;
}

// ── Klaim (C-A02/C-A04) ─────────────────────────────────────

export interface HasilGroupingRingkasDTO {
  sistem: "idrg" | "inacbg";
  kode: string;
  deskripsi: string;
  tarif: number;
  final: boolean;
  /** false = tidak bisa di-grouping (iDRG berawalan 36, INA-CBG berawalan X). */
  valid: boolean;
}

export interface KlaimListItemDTO {
  id: string;
  noSep: string;
  kunjunganId: string;
  pasien: PasienRingkasDTO;
  jenisRawat: JenisRawat;
  masukAt: string;
  pulangAt: string | null;
  dpjp: string | null;
  tahap: KlaimTahap;
  statusBpjs: StatusBpjs | null;
  /** Data sumber EHIS berubah sesudah data klaim dikirim (EKL-FR-B8). */
  basi: { ya: boolean; alasan: string | null };
  idrg: HasilGroupingRingkasDTO | null;
  inacbg: HasilGroupingRingkasDTO | null;
  tarifRsBruto: number;
  galat: GalatEklaimDTO | null;
  tenggat: TenggatDTO;
  /** Nama tampilan koder terakhir (bukan NIK). */
  koder: string | null;
  /** Status pengiriman (EG-33) — antre/ditahan tetap di kelompok Siap kirim dengan penanda. */
  kirim: KirimDTO;
  updatedAt: string;
  version: number;
}

export interface KlaimListQuery {
  q?: string;
  kunjunganId?: string;
  /** Bulan layanan "YYYY-MM" (acuan periode tersimpan di klaim) — tanpa = klaim terakhir diubah, dibatasi. */
  bulan?: string;
}

// ── Periode klaim (C-A24) ───────────────────────────────────

/** Ringkasan satu bulan layanan: belum diklaim + klaim per tahap & status BPJS. */
export interface PeriodeBulanDTO {
  /** "YYYY-MM". */
  bulan: string;
  /** Batas ajuan klaim bulan ini (kalender RS "YYYY-MM-DD"). */
  batasAjuan: string;
  /** Klaim bulan ini mulai kedaluwarsa (kalender RS "YYYY-MM-DD"). */
  kedaluwarsaMulai: string;
  kandidat: { total: number; ri: number; rj: number; belumPulang: number };
  klaim: {
    total: number;
    ri: number;
    rj: number;
    perTahap: Partial<Record<KlaimTahap, number>>;
    perStatusBpjs: Partial<Record<StatusBpjs, number>>;
  };
}

export interface PeriodeDTO {
  /** Hari ini menurut zona RS ("YYYY-MM-DD"). */
  hariIni: string;
  /** Bulan yang sedang diajukan (periode bawaan Daftar Klaim). */
  bulanPengajuan: string;
  /** Bulan berjalan + bulan yang klaimnya belum kedaluwarsa, terbaru dulu. */
  bulan: PeriodeBulanDTO[];
  /** Data sumber melebihi batas hitung — angka bisa kurang dari sebenarnya. */
  terpotong: boolean;
}

/** C-A15 (input manual — EKL-FR-G1 P0; `get_claim_status` menyusul bila cons-id terpasang di E-Klaim). */
export interface CatatStatusBpjsInput {
  status: StatusBpjs;
  /** Catatan verifikator — wajib untuk Pending, Tidak layak, dan Dispute. */
  keterangan: string | null;
  expectedVersion: number;
}

/** C-A18 — hapus klaim yang belum diproses (alasan wajib, EKL-FR-E6). */
export interface HapusKlaimInput {
  alasan: string;
  expectedVersion: number;
}

/** Asal nilai isian `set_claim_data` — membuat sumber tiap nilai terlihat sebelum dikirim. */
export type AsalNilai = "ehis" | "turunan" | "konfigurasi" | "konstanta" | "kosong" | "belum_didukung" | "tidak_berlaku";

export interface IsianKlaimDTO {
  /** Nama field E-Klaim (C-D02), mis. "cara_masuk". */
  kunci: string;
  label: string;
  /** Nilai siap tampil (sudah diterjemahkan), "—" bila kosong. */
  tampil: string;
  /** Kode mentah yang dikirim, mis. "emd" — null bila sama dengan `tampil` atau kosong. */
  kode: string | null;
  asal: AsalNilai;
  /** Asal data di EHIS, mis. "Disposisi terakhir · Pulang". */
  sumber: string;
  /** Rujukan gap, mis. "EG-11". */
  gap: string | null;
  catatan: string | null;
}

export interface KelompokIsianDTO {
  judul: string;
  isian: IsianKlaimDTO[];
}

export const TARIF_RS_KUNCI = [
  "prosedur_non_bedah",
  "prosedur_bedah",
  "konsultasi",
  "tenaga_ahli",
  "keperawatan",
  "penunjang",
  "radiologi",
  "laboratorium",
  "pelayanan_darah",
  "rehabilitasi",
  "kamar",
  "rawat_intensif",
  "obat",
  "obat_kronis",
  "obat_kemoterapi",
  "alkes",
  "bmhp",
  "sewa_alat",
] as const;
export type TarifRsKunci = (typeof TARIF_RS_KUNCI)[number];

export interface TarifRsBarisDTO {
  kunci: TarifRsKunci;
  nilai: number;
  /** Kategori billing / katalog yang dipetakan ke kunci ini. */
  sumber: string[];
}

/** `tarif_rs` 18 kategori dari invoice Final episode (C-D03). */
export interface TarifRsDTO {
  baris: TarifRsBarisDTO[];
  totalBruto: number;
  /** Baris invoice yang belum punya pemetaan → memblokir pengiriman. */
  tidakTerpetakan: { deskripsi: string; kategoriBilling: string; nilai: number }[];
  invoiceFinal: boolean;
}

export interface KodingItemDTO {
  id: string;
  sistem: "idrg" | "inacbg";
  jenis: "dx" | "px";
  /** Urutan diagnosa; diagnosa urutan 1 = diagnosa utama. */
  urutan: number;
  kode: string;
  deskripsi: string;
  /** Jumlah prosedur (notasi `+N`), 1 untuk diagnosa. */
  jumlah: number;
  /** Kelompok setting untuk kode prosedur berulang (notasi `#`), null = tunggal. */
  grupSetting: number | null;
  /** Sesudah import iDRG → INA-CBG: kode IM tidak berlaku di INA-CBG (E2101). */
  imTidakBerlaku: boolean;
  /** Kode diagnosa/prosedur klinis asal (ICD WHO), null bila ditambah koder. */
  sumberKlinis: string | null;
  oleh: string;
  at: string;
}

export interface OpsiGroupingDTO {
  kode: string;
  deskripsi: string;
  tarif: number;
}

/** Satu kali grouping (C-S04, append-only). */
export interface GroupingRunDTO {
  id: string;
  sistem: "idrg" | "inacbg";
  stage: 1 | 2;
  kode: string;
  deskripsi: string;
  mdc: string | null;
  costWeight: number | null;
  tarif: number;
  valid: boolean;
  /** `topup_options` (iDRG) / `special_cmg_option` (INA-CBG) dari stage 1. */
  opsi: OpsiGroupingDTO[];
  /** Kode opsi yang dipilih di stage 2 (kosong = ditolak semua). */
  pilihan: string[];
  logicVersion: string;
  oleh: string;
  at: string;
}

// ── Diagnosa & prosedur klinis (C-D07) ──────────────────────

/** Padanan kode IM dari pencarian E-Klaim (C-M28/29); null = tak ada padanan pasti → ditinjau koder. */
export interface PadananImDTO {
  kode: string;
  deskripsi: string;
  /** false = kode IM tak dikenal INA-CBG → dikoding ulang sesudah import (E2101). */
  berlakuInacbg: boolean;
}

/** Diagnosa klinis RME (ICD-10 WHO) — ditulis DPJP/PPA, dikirim ke SATUSEHAT, TIDAK diubah koder. */
export interface DiagnosaKlinisDTO {
  id: string;
  kunjunganId: string;
  unit: UnitKunjungan;
  kode: string;
  nama: string;
  tipe: "Utama" | "Sekunder" | "Komplikasi" | "Komorbid";
  status: "Pasti" | "Dicurigai" | "Diferensial";
  penulis: string;
  at: string;
  padananIm: PadananImDTO | null;
}

/** Prosedur klinis RME (ICD-9-CM). */
export interface ProsedurKlinisDTO {
  id: string;
  kunjunganId: string;
  unit: UnitKunjungan;
  kode: string;
  nama: string;
  jumlah: number;
  penulis: string;
  at: string;
  padananIm: PadananImDTO | null;
}

/** Sumber saran koding iDRG: seluruh diagnosa & prosedur klinis episode (Utama dulu). */
export interface KlinisKlaimDTO {
  diagnosa: DiagnosaKlinisDTO[];
  prosedur: ProsedurKlinisDTO[];
}

// ── Koding, grouping, referensi (C-A06/C-A07/C-A08/C-A19) ───

export interface KodeKodingInput {
  kode: string;
  /** Jumlah prosedur (`+N`); diagnosa selalu 1. */
  jumlah: number;
  /** Kode klinis asal, null bila ditambah koder. */
  sumberKlinis: string | null;
}

/** C-A06 — urutan array = urutan kode (diagnosa pertama = diagnosa utama). */
export interface SimpanKodingInput {
  diagnosa: KodeKodingInput[];
  prosedur: KodeKodingInput[];
  expectedVersion: number;
}

/** C-A07 — stage 2 memakai `pilihan` (kosong = tolak semua opsi). */
export interface GroupingInput {
  sistem: "idrg" | "inacbg";
  stage: 1 | 2;
  pilihan: string[];
  expectedVersion: number;
}

/** C-A08 — final / re-edit iDRG. */
export interface VersiInput {
  expectedVersion: number;
}

/** C-A20 `POST /eklaim/klaim/:id/sitb`. */
export interface ValidasiSitbInput {
  nomorRegister: string;
  expectedVersion: number;
}

/** C-A19 — hasil pencarian kode (cache 24 jam di server). */
export interface ReferensiKodeDTO {
  sistem: "idrg" | "inacbg";
  jenis: "dx" | "px";
  kode: string;
  deskripsi: string;
  /** Kode IM yang tidak dikenal INA-CBG — harus diganti sesudah import (E2101). */
  berlakuInacbg: boolean;
}

export interface ReferensiQuery {
  sistem: "idrg" | "inacbg";
  jenis: "dx" | "px";
  q: string;
}

export interface StatusBpjsRiwayatDTO {
  status: StatusBpjs;
  keterangan: string | null;
  sumber: "ws" | "manual";
  tanggal: string;
  oleh: string | null;
}

/** Jejak panggilan E-Klaim (C-S07) — tanpa isi payload. */
export interface AuditKlaimDTO {
  id: string;
  at: string;
  method: string;
  hasil: "ok" | "galat";
  errorNo: string | null;
  durasiMs: number;
  oleh: string;
  mode: ModeKonektor;
}

/**
 * Status pengiriman klaim: antre = ada di antrean kirim, dicoba (lagi) otomatis · ditahan = antrean berhenti
 * (batas percobaan / konfigurasi), perlu tindakan · gagal = ditolak E-Klaim, kembali ke koder.
 */
export interface KirimDTO {
  status: "belum" | "antre" | "ditahan" | "terkirim" | "gagal";
  kemkesAt: string | null;
  bpjsAt: string | null;
  keterangan: string | null;
}

// ── Antrean kirim (EG-33, C-A13/C-A14/C-A25) ────────────────

export type StatusAntreanKirim = "menunggu" | "diproses" | "berhasil" | "ditahan" | "gagal" | "dibatalkan";

export interface AntreanKirimItemDTO {
  id: string;
  klaimId: string;
  noSep: string;
  /** null bila klaim sudah dihapus. */
  pasien: { nama: string; noRm: string } | null;
  jenisRawat: JenisRawat;
  /** "YYYY-MM" bulan layanan klaim (null bila belum ada acuan). */
  bulan: string | null;
  asal: "individual" | "kolektif";
  status: StatusAntreanKirim;
  percobaan: number;
  maksPercobaan: number;
  /** Jadwal percobaan berikutnya (status menunggu). */
  jadwalAt: string | null;
  selesaiAt: string | null;
  galat: GalatEklaimDTO | null;
  keterangan: string | null;
  dimintaOleh: string;
  createdAt: string;
  updatedAt: string;
}

export interface AntreanKirimDTO {
  /** Aktif & ditahan seluruhnya; berhasil/gagal/dibatalkan sejak 24 jam terakhir. */
  jumlah: Record<StatusAntreanKirim, number>;
  items: AntreanKirimItemDTO[];
  /** Runner latar aktif (EKLAIM_ANTREAN_INTERVAL_MS > 0) — bila mati, antrean hanya jalan lewat "Proses sekarang". */
  runnerAktif: boolean;
  /** Konektor ditahan sirkuit (gagal transport beruntun) — antrean menunggu sampai pulih. */
  sirkuitTerbuka: boolean;
}

export interface KirimKolektifHasilDTO {
  dimasukkan: number;
  dilewati: { klaimId: string; noSep: string | null; alasan: string }[];
}

export interface KlaimDetailDTO extends KlaimListItemDTO {
  episode: EpisodeKunjunganDTO[];
  kelasHak: KelasHak;
  kesiapan: KesiapanDTO;
  dataKlaim: KelompokIsianDTO[];
  tarifRs: TarifRsDTO;
  /** Diagnosa & prosedur klinis episode — saran koding (C-D07). */
  klinis: KlinisKlaimDTO;
  koding: KodingItemDTO[];
  grouping: GroupingRunDTO[];
  statusBpjsRiwayat: StatusBpjsRiwayatDTO[];
  audit: AuditKlaimDTO[];
  kirim: KirimDTO;
  /** Validasi No. Register SITB (C-A20). */
  sitb: SitbDTO;
  /** Terakhir disinkronkan dari E-Klaim (`get_claim_data`). */
  lastPulledAt: string | null;
}

/**
 * C-A20 — status SITB klaim. `berlaku` = ada diagnosa TB (A15–A19) di diagnosa klinis episode ATAU koding
 * klaim → final klaim menunggu No. Register SITB tervalidasi (E2066).
 */
export interface SitbDTO {
  berlaku: boolean;
  /** Kode TB pemicu (unik, urut kemunculan) — dari koding klaim lebih dulu, lalu diagnosa klinis. */
  kodeTb: string[];
  nomor: string | null;
  validAt: string | null;
  validOleh: string | null;
}

// ── Koneksi (C-A21) ─────────────────────────────────────────

export interface KoneksiDTO {
  /**
   * Asal data di browser: `server` = BFF EHIS → konektor (mode di bawah) · `contoh` = simulasi di memori
   * browser (NEXT_PUBLIC_EKLAIM_SUMBER=contoh), tidak menyentuh database.
   */
  sumber: "server" | "contoh";
  /** Mode konektor server: `mock` = ws.php tiruan di server (data EHIS nyata, tidak sampai ke E-Klaim). */
  mode: ModeKonektor;
  status: "tersambung" | "terputus" | "belum_dikonfigurasi";
  versiEklaim: string | null;
  diperiksaAt: string | null;
  kunciDiubahAt: string | null;
  /** Bulan layanan pertama yang wajib berkas RME (SEB 30 Jul 2026, bawaan "2027-06"). */
  bulanWajibRme: string;
  /** Kode tarif RS sudah diatur — tanpa kode tarif E-Klaim menolak grouping (E2014, EG-19). */
  kodeTarifAda: boolean;
}
