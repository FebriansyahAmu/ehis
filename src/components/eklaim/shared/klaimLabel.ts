// Label, nada warna, dan formatter bersama tampilan E-Klaim (alur WS 5.10 — PRD-EKLAIM-INTEGRASI).
// Warna selalu disertai teks (bukan warna saja). Peta nada mengikuti badge bersama BPJS:
//   slate = netral/menunggu · sky = iDRG · teal = INA-CBG · emerald = selesai/layak ·
//   amber = perlu perhatian · rose = ditolak/galat · cyan = rawat inap · blue = dispute.

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { hariIniISO, selisihHari } from "@/components/bpjs/shared/tanggal";
import { KLAIM_TAHAP } from "@/lib/schemas/eklaim/klaim";
import type {
  AsalNilai,
  KelasGalat,
  KlaimListItemDTO,
  KlaimTahap,
  StatusBpjs,
  SyaratKode,
  TarifRsKunci,
  TenggatDTO,
} from "@/lib/schemas/eklaim/klaim";

// ── Tahap ───────────────────────────────────────────────────

export const TAHAP_INFO: Record<KlaimTahap, { label: string; tone: BadgeTone; berikutnya: string }> = {
  Draft: { label: "Koding iDRG", tone: "slate", berikutnya: "Koding & grouping iDRG" },
  IdrgGrouped: { label: "iDRG di-grouping", tone: "sky", berikutnya: "Final iDRG" },
  IdrgFinal: { label: "iDRG final", tone: "sky", berikutnya: "Import ke INA-CBG" },
  InacbgKoding: { label: "Koding INA-CBG", tone: "teal", berikutnya: "Grouping INA-CBG" },
  InacbgGrouped: { label: "INA-CBG di-grouping", tone: "teal", berikutnya: "Final INA-CBG" },
  InacbgFinal: { label: "INA-CBG final", tone: "teal", berikutnya: "Final klaim" },
  Final: { label: "Siap kirim", tone: "emerald", berikutnya: "Kirim ke pusat data" },
  Terkirim: { label: "Terkirim", tone: "emerald", berikutnya: "Tunggu verifikasi BPJS" },
};

/** Kelompok tahap untuk saringan worklist & ringkasan Beranda. */
export type KelompokTahap = "idrg" | "inacbg" | "final" | "terkirim";

export const KELOMPOK_TAHAP: Record<KelompokTahap, { label: string; tahap: readonly KlaimTahap[]; ket: string }> = {
  idrg: { label: "iDRG", tahap: ["Draft", "IdrgGrouped"], ket: "Koding, grouping, dan final iDRG" },
  inacbg: { label: "INA-CBG", tahap: ["IdrgFinal", "InacbgKoding", "InacbgGrouped", "InacbgFinal"], ket: "Import, koding ulang, grouping, final INA-CBG" },
  final: { label: "Siap kirim", tahap: ["Final"], ket: "Klaim final, menunggu dikirim" },
  terkirim: { label: "Terkirim", tahap: ["Terkirim"], ket: "Sudah di pusat data Kemenkes & BPJS" },
};

export function kelompokDari(t: KlaimTahap): KelompokTahap {
  return (Object.keys(KELOMPOK_TAHAP) as KelompokTahap[]).find((k) => KELOMPOK_TAHAP[k].tahap.includes(t)) ?? "idrg";
}

/**
 * Tujuh langkah alur klaim (sama dengan AlurTahap di detail): data klaim → grouping iDRG → final iDRG →
 * grouping INA-CBG → final INA-CBG → final klaim → terkirim. Nilai = indeks tahap tempat langkah selesai.
 */
const LANGKAH_SELESAI_MULAI = [0, "IdrgGrouped", "IdrgFinal", "InacbgGrouped", "InacbgFinal", "Final", "Terkirim"].map((t) =>
  typeof t === "number" ? t : KLAIM_TAHAP.indexOf(t as KlaimTahap),
);
export const JUMLAH_LANGKAH = LANGKAH_SELESAI_MULAI.length;

/** Jumlah langkah alur yang sudah selesai untuk tahap ini (1 = baru data klaim, 7 = terkirim). */
export function langkahSelesai(t: KlaimTahap): number {
  const i = KLAIM_TAHAP.indexOf(t);
  return LANGKAH_SELESAI_MULAI.filter((m) => i >= m).length;
}

// ── Status BPJS ─────────────────────────────────────────────

export const STATUS_BPJS_INFO: Record<StatusBpjs, { label: string; tone: BadgeTone; ket: string }> = {
  BelumDiverifikasi: { label: "Belum diverifikasi", tone: "slate", ket: "Terkirim, verifikator BPJS belum memberi hasil" },
  Layak: { label: "Layak", tone: "emerald", ket: "Lolos verifikasi, menunggu pembayaran" },
  Pending: { label: "Pending", tone: "amber", ket: "Dikembalikan dengan catatan — RS konfirmasi atau revisi" },
  TidakLayak: { label: "Tidak layak", tone: "rose", ket: "Ditolak verifikator" },
  Dispute: { label: "Dispute", tone: "blue", ket: "Sengketa klaim antara RS dan BPJS" },
  Dibayar: { label: "Dibayar", tone: "emerald", ket: "Sudah masuk pembayaran" },
};

/** Status yang wajib disertai catatan verifikator saat dicatat manual. */
export const STATUS_BUTUH_CATATAN: readonly StatusBpjs[] = ["Pending", "TidakLayak", "Dispute"];

// ── Perlu tindakan ──────────────────────────────────────────

export type AlasanTindakan = "basi" | "galat" | "ungroupable" | "pending" | "tidak_layak";

export const ALASAN_TINDAKAN: Record<AlasanTindakan, { label: string; tone: BadgeTone }> = {
  basi: { label: "Data berubah", tone: "amber" },
  galat: { label: "Galat E-Klaim", tone: "rose" },
  ungroupable: { label: "Tak bisa di-grouping", tone: "rose" },
  pending: { label: "Pending BPJS", tone: "amber" },
  tidak_layak: { label: "Tidak layak", tone: "rose" },
};

/** Alasan sebuah klaim butuh tindakan (urutan = prioritas tampil). */
export function alasanTindakan(k: Pick<KlaimListItemDTO, "basi" | "galat" | "idrg" | "inacbg" | "statusBpjs">): AlasanTindakan[] {
  const a: AlasanTindakan[] = [];
  if (k.galat && k.galat.kelas !== "grouping") a.push("galat");
  if ((k.idrg && !k.idrg.valid) || (k.inacbg && !k.inacbg.valid)) a.push("ungroupable");
  if (k.basi.ya) a.push("basi");
  if (k.statusBpjs === "Pending") a.push("pending");
  if (k.statusBpjs === "TidakLayak") a.push("tidak_layak");
  return a;
}

/** Klaim butuh tindakan koder / tim klaim (dipakai saringan worklist & ringkasan alur). */
export const perluTindakan = (k: Pick<KlaimListItemDTO, "basi" | "galat" | "idrg" | "inacbg" | "statusBpjs">) => alasanTindakan(k).length > 0;

/** Saringan kelompok worklist klaim: semua · perlu tindakan · kelompok tahap. */
export type SaringKelompok = "semua" | "tindakan" | KelompokTahap;

// ── Galat (C-E1) ────────────────────────────────────────────

export const KELAS_GALAT_INFO: Record<KelasGalat, { judul: string; saran: string }> = {
  konfigurasi: { judul: "Konfigurasi konektor bermasalah", saran: "Admin perlu memeriksa URL ws.php, kunci enkripsi, dan kode tarif RS di E-Klaim → Konfigurasi, lalu menekan Uji koneksi." },
  transport: { judul: "Server E-Klaim tidak terjangkau", saran: "Panggilan dicoba ulang otomatis. Bila berulang, periksa jaringan ke server E-Klaim." },
  duplikat: { judul: "SEP sudah punya klaim di E-Klaim", saran: "Bila klaim itu milik kunjungan yang sama, adopsi klaim yang ada." },
  data: { judul: "Isian klaim ditolak E-Klaim", saran: "Perbaiki sumber datanya, lalu kirim ulang data klaim." },
  tahap: { judul: "Tahap klaim di E-Klaim berbeda", saran: "Tarik data dari E-Klaim untuk melihat tahap sebenarnya." },
  grouping: { judul: "Hasil grouping tidak valid", saran: "Periksa koding (kesesuaian jenis kelamin, umur, kode pelengkap), lalu grouping ulang." },
  program: { judul: "Validasi program belum lengkap", saran: "Validasi No. Register SITB untuk diagnosa TB." },
  koding_inacbg: { judul: "Kode IM tidak berlaku di INA-CBG", saran: "Ganti kode yang ditandai dengan kode INA-CBG sebelum grouping." },
  lain: { judul: "Galat E-Klaim", saran: "Lihat pesan asli dari E-Klaim." },
};

// ── Kesiapan ────────────────────────────────────────────────

export const SYARAT_LABEL: Record<SyaratKode, string> = {
  sep_terbit: "SEP terbit",
  kunjungan_selesai: "Kunjungan selesai",
  invoice_final: "Invoice Final",
  identitas_pasien: "Identitas pasien",
  nik_koder: "NIK koder",
  sitb: "Validasi SITB",
  resume_tte: "Resume ber-TTE",
  nik_dukcapil: "NIK tervalidasi Dukcapil",
  encounter_satusehat: "Encounter SATUSEHAT",
  ventilator: "Jam ventilator",
};

// ── Asal nilai isian set_claim_data ─────────────────────────

export const ASAL_INFO: Record<AsalNilai, { label: string; tone: BadgeTone; ket: string }> = {
  ehis: { label: "EHIS", tone: "slate", ket: "Diambil langsung dari data EHIS" },
  turunan: { label: "Turunan", tone: "sky", ket: "Dihitung / diterjemahkan dari data EHIS" },
  konfigurasi: { label: "Konfigurasi", tone: "teal", ket: "Dari pengaturan modul E-Klaim" },
  konstanta: { label: "Tetap", tone: "slate", ket: "Nilai tetap untuk klaim JKN" },
  kosong: { label: "Kosong", tone: "amber", ket: "Data sumber belum diisi di EHIS" },
  belum_didukung: { label: "Belum didukung", tone: "rose", ket: "EHIS belum mencatat data ini" },
  tidak_berlaku: { label: "Tidak berlaku", tone: "slate", ket: "Tidak dipakai untuk jenis rawat ini" },
};

// ── Method E-Klaim (jejak panggilan) ────────────────────────

const METHOD_LABEL: Record<string, string> = {
  new_claim: "Buat klaim",
  set_claim_data: "Kirim data klaim",
  get_claim_data: "Tarik data klaim",
  idrg_diagnosa_set: "Simpan diagnosa iDRG",
  idrg_procedure_set: "Simpan prosedur iDRG",
  idrg_grouper_final: "Final iDRG",
  idrg_grouper_reedit: "Re-edit iDRG",
  idrg_to_inacbg_import: "Import iDRG ke INA-CBG",
  inacbg_diagnosa_set: "Simpan diagnosa INA-CBG",
  inacbg_procedure_set: "Simpan prosedur INA-CBG",
  inacbg_grouper_final: "Final INA-CBG",
  inacbg_grouper_reedit: "Re-edit INA-CBG",
  sitb_validate: "Validasi SITB",
  sitb_invalidate: "Batal validasi SITB",
  claim_final: "Final klaim",
  reedit_claim: "Buka final klaim",
  send_claim_individual: "Kirim ke pusat data",
  get_claim_status: "Cek status BPJS",
};

/** "grouper · idrg · stage 1" → "Grouping iDRG (stage 1)"; method tak dikenal tampil apa adanya. */
export function labelMethod(method: string): string {
  const g = /^grouper · (idrg|inacbg) · stage (\d)$/.exec(method);
  if (g) return `Grouping ${g[1] === "idrg" ? "iDRG" : "INA-CBG"} (stage ${g[2]})`;
  return METHOD_LABEL[method] ?? method;
}

// ── Tarif RS 18 kategori (C-D03) ────────────────────────────

export const TARIF_RS_LABEL: Record<TarifRsKunci, string> = {
  prosedur_non_bedah: "Prosedur non bedah",
  prosedur_bedah: "Prosedur bedah",
  konsultasi: "Konsultasi",
  tenaga_ahli: "Tenaga ahli",
  keperawatan: "Keperawatan",
  penunjang: "Penunjang",
  radiologi: "Radiologi",
  laboratorium: "Laboratorium",
  pelayanan_darah: "Pelayanan darah",
  rehabilitasi: "Rehabilitasi",
  kamar: "Kamar / akomodasi",
  rawat_intensif: "Rawat intensif",
  obat: "Obat",
  obat_kronis: "Obat kronis",
  obat_kemoterapi: "Obat kemoterapi",
  alkes: "Alat kesehatan",
  bmhp: "BMHP",
  sewa_alat: "Sewa alat",
};

// ── Format ──────────────────────────────────────────────────

const RP = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const RP_RINGKAS = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", notation: "compact", maximumFractionDigits: 1 });
const ANGKA = new Intl.NumberFormat("id-ID");
const TGL_PENDEK = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
const TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const JAM = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });
const BULAN = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });

export const rp = (n: number) => RP.format(n);
export const rpRingkas = (n: number) => (Math.abs(n) < 1_000_000 ? RP.format(n) : RP_RINGKAS.format(n));
export const angka = (n: number) => ANGKA.format(n);
export const fmtJam = (d: Date) => JAM.format(d);

/** Instan ISO → "3 Des". */
export const tglPendek = (iso: string) => TGL_PENDEK.format(new Date(iso));
/** Instan ISO → "3 Des 2026". */
export const tgl = (iso: string) => TGL.format(new Date(iso));
/** Instan ISO → "3 Des 2026 09.15". */
export const waktu = (iso: string) => WAKTU.format(new Date(iso));

/** "YYYY-MM-DD" tanggal kalender → "10 Des" (dibaca lokal, tidak digeser zona). */
export function tglKalender(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return TGL_PENDEK.format(new Date(y, m - 1, d));
}

/** "YYYY-MM" → "November 2026". */
export function labelBulan(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return BULAN.format(new Date(y, m - 1, 1));
}

/** Instan ISO → "5 menit lalu" / "2 jam lalu" / "3 hari lalu". */
export function waktuRelatif(iso: string, sekarang: number = Date.now()): string {
  const detik = Math.max(0, Math.round((sekarang - new Date(iso).getTime()) / 1000));
  if (detik < 60) return "baru saja";
  const menit = Math.floor(detik / 60);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  return hari < 30 ? `${hari} hari lalu` : tgl(iso);
}

/** Lama rawat dalam hari kalender (min 1 untuk rawat inap yang sudah pulang). */
export function lamaRawat(masukAt: string, pulangAt: string | null): number | null {
  if (!pulangAt) return null;
  const a = new Date(masukAt);
  const b = new Date(pulangAt);
  const da = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const db = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
  return Math.max(1, Math.round((db - da) / 86_400_000));
}

/** Sisa hari ke batas pengajuan (negatif = lewat). */
export function sisaTenggat(t: TenggatDTO): number {
  return selisihHari(hariIniISO(), t.batasAjuan) ?? 0;
}

export function nadaTenggat(sisa: number): BadgeTone {
  if (sisa < 0) return "rose";
  if (sisa <= 7) return "amber";
  return "slate";
}

export function labelSisa(sisa: number): string {
  if (sisa < 0) return `lewat ${angka(-sisa)} hari`;
  if (sisa === 0) return "hari ini";
  return `${angka(sisa)} hari lagi`;
}
