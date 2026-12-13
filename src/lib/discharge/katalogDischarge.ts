// Katalog & aturan murni Discharge Planning (Perencanaan Pemulangan Pasien / P3) Rawat Inap.
// Dipakai bersama FE + server (tanpa dependensi React/DB).
//
// Acuan (dibaca dari teks resmi KMK HK.01.07/MENKES/1596/2024 — STARKES):
//   • PP 1 isi minimal pengkajian awal butir m) "Perencanaan pemulangan pasien (Discharge Planning)".
//   • AKP 5  — P3 dimulai sejak awal & dicatat di pengkajian awal; kriteria pemulangan; rencana &
//              instruksi pemulangan didokumentasikan + diberikan TERTULIS; tindak lanjut ke faskes.
//   • AKP 5.1 — ringkasan pasien pulang dijelaskan ke pasien/keluarga (dibuat di tab Pasien Pulang).
//   • KE 3   — pengkajian kemampuan & kemauan belajar (pendidikan, bahasa/penerjemah, hambatan
//              emosional & motivasi, keterbatasan fisik & kognitif, kesediaan, nilai & pilihan).
//   • KE 4   — materi edukasi (cuci tangan, obat aman, alat medis, interaksi obat-makanan, nutrisi,
//              nyeri, rehabilitasi, asuhan lanjutan di rumah) · KE 5 — pastikan pasien memahami
//              (umpan balik / teach-back) · KE 6 — edukasi lanjutan di komunitas (FKTP).
//   • PKPO 4 — rekonsiliasi obat sebelum pulang.
// Skor risiko rawat ulang 30 hari = LACE (van Walraven dkk., CMAJ 2010): L lama rawat · A masuk
// darurat · C Charlson · E kunjungan IGD 6 bulan. Kriteria skrining = praktik formulir P3 RS
// Indonesia (lansia ≥ 60 th — UU 13/1998, mobilitas, perawatan lanjutan, bantuan ADL, rawat ulang).

// ── Skrining P3 (≤ 24 jam sejak masuk) ───────────────────────────────────────

export const KRITERIA_SKRINING = [
  { key: "usia", label: "Usia ≥ 60 tahun", ket: "Lansia (UU 13/1998)" },
  { key: "mobilitas", label: "Keterbatasan mobilitas", ket: "Butuh alat bantu jalan / tirah baring" },
  { key: "perawatanLanjutan", label: "Perawatan atau pengobatan lanjutan di rumah", ket: "Luka, injeksi, oksigen, kateter, NGT, stoma" },
  { key: "bantuanAdl", label: "Butuh bantuan aktivitas sehari-hari", ket: "Mandi, makan, berpakaian, toileting" },
  { key: "rawatUlang", label: "Rawat ulang ≤ 30 hari", ket: "Masuk lagi untuk masalah serupa" },
  { key: "tinggalSendiri", label: "Tinggal sendiri / tanpa pendamping", ket: "Tidak ada yang merawat di rumah" },
] as const;

export type KunciSkrining = (typeof KRITERIA_SKRINING)[number]["key"];
/** null = belum dinilai · true = ya · false = tidak. */
export type Skrining = Record<KunciSkrining, boolean | null>;

export const SKRINING_KOSONG: Skrining = {
  usia: null, mobilitas: null, perawatanLanjutan: null, bantuanAdl: null, rawatUlang: null, tinggalSendiri: null,
};

export function hasilSkrining(s: Skrining): { selesai: boolean; terisi: number; positif: number; perluLengkap: boolean } {
  const nilai = KRITERIA_SKRINING.map((k) => s[k.key]);
  const terisi = nilai.filter((v) => v !== null).length;
  const positif = nilai.filter((v) => v === true).length;
  return { selesai: terisi === nilai.length, terisi, positif, perluLengkap: positif > 0 };
}

// ── Rencana pulang ────────────────────────────────────────────────────────────

export const TUJUAN_PULANG = [
  { value: "rumah", label: "Rumah (mandiri)" },
  { value: "rumah_homecare", label: "Rumah + home care" },
  { value: "fasilitas_lanjutan", label: "Fasilitas perawatan lanjutan" },
  { value: "rujuk_rs", label: "Rujuk ke RS lain" },
  { value: "panti", label: "Panti / rumah singgah" },
] as const;
export type TujuanPulang = (typeof TUJUAN_PULANG)[number]["value"];

export const TRANSPORTASI = [
  { value: "keluarga", label: "Kendaraan keluarga" },
  { value: "ambulans", label: "Ambulans" },
  { value: "umum", label: "Kendaraan umum / daring" },
  { value: "lainnya", label: "Lainnya" },
] as const;
export type Transportasi = (typeof TRANSPORTASI)[number]["value"];

/** Kebutuhan pelayanan lanjutan / tindak lanjut (AKP 5 EP d · KE 6). */
export const LAYANAN_LANJUTAN = [
  "Kontrol poliklinik", "Rehabilitasi medik (KFR)", "Rujuk balik FKTP / PRB", "Prolanis / Posbindu",
  "Konseling gizi", "Perawatan paliatif", "Dukungan psikososial", "Home care",
] as const;

export const HOMECARE_OPSI = [
  "Perawatan luka", "Injeksi / infus", "Pemantauan TTV", "Fisioterapi",
  "Nebulisasi", "Ganti kateter", "Perawatan NGT", "Perawatan stoma",
] as const;

export const ALAT_BANTU_OPSI = [
  "Kursi roda", "Kruk / tongkat", "Walker", "Oksigen konsentrator",
  "Nebulizer", "Tensimeter", "Oksimeter", "Glukometer",
] as const;

// ── Kesiapan belajar (KE 3) ───────────────────────────────────────────────────

export const PENDIDIKAN = [
  { value: "tidak_sekolah", label: "Tidak sekolah / buta huruf" },
  { value: "dasar", label: "SD–SMP" },
  { value: "menengah", label: "SMA" },
  { value: "tinggi", label: "Perguruan tinggi" },
] as const;

export const HAMBATAN_BELAJAR = [
  "Penglihatan", "Pendengaran", "Gangguan kognitif", "Kelemahan fisik / nyeri",
  "Emosional / cemas", "Motivasi kurang", "Bahasa", "Budaya / keyakinan",
] as const;

export const KESEDIAAN = [
  { value: "bersedia", label: "Bersedia" },
  { value: "ragu", label: "Ragu-ragu" },
  { value: "menolak", label: "Menolak" },
] as const;
export type Kesediaan = (typeof KESEDIAAN)[number]["value"];

export interface KesiapanBelajar {
  pendidikan: string;
  bahasa: string;
  penerjemah: boolean;
  hambatan: string[];
  kesediaan: Kesediaan | "";
  nilai: string;
}
export const KESIAPAN_BELAJAR_KOSONG: KesiapanBelajar = {
  pendidikan: "", bahasa: "Bahasa Indonesia", penerjemah: false, hambatan: [], kesediaan: "", nilai: "",
};

// ── LACE (risiko rawat ulang / kematian 30 hari) ──────────────────────────────

/** Bobot komorbid Charlson versi LACE (van Walraven 2010). */
export const KOMORBID_CHARLSON = [
  { key: "mi", label: "Riwayat infark miokard", bobot: 1 },
  { key: "serebrovaskular", label: "Penyakit serebrovaskular", bobot: 1 },
  { key: "vaskularPerifer", label: "Penyakit vaskular perifer", bobot: 1 },
  { key: "dmTanpaKomplikasi", label: "Diabetes tanpa komplikasi", bobot: 1 },
  { key: "gagalJantung", label: "Gagal jantung kongestif", bobot: 2 },
  { key: "dmKomplikasi", label: "Diabetes dengan kerusakan organ", bobot: 2 },
  { key: "paruKronik", label: "Penyakit paru kronik (PPOK/asma)", bobot: 2 },
  { key: "hatiRingan", label: "Penyakit hati ringan", bobot: 2 },
  { key: "kanker", label: "Kanker (termasuk limfoma/leukemia)", bobot: 2 },
  { key: "demensia", label: "Demensia", bobot: 3 },
  { key: "jaringanIkat", label: "Penyakit jaringan ikat", bobot: 3 },
  { key: "aids", label: "HIV/AIDS", bobot: 4 },
  { key: "hatiBerat", label: "Penyakit hati sedang–berat", bobot: 4 },
  { key: "metastasis", label: "Tumor padat metastasis", bobot: 6 },
] as const;

export interface LaceInput {
  /** Masuk lewat jalur darurat (IGD). null = belum ditentukan. */
  darurat: boolean | null;
  komorbid: string[];
  /** Jumlah kunjungan IGD 6 bulan sebelum masuk (tidak termasuk episode ini). */
  kunjunganIgd: number | null;
}
export const LACE_KOSONG: LaceInput = { darurat: null, komorbid: [], kunjunganIgd: null };

export type RisikoLace = "rendah" | "sedang" | "tinggi";

export function poinLamaRawat(hari: number): number {
  if (hari < 1) return 0;
  if (hari <= 3) return hari;
  if (hari <= 6) return 4;
  if (hari <= 13) return 5;
  return 7;
}

export function skorCharlson(komorbid: readonly string[]): number {
  return KOMORBID_CHARLSON.reduce((n, k) => n + (komorbid.includes(k.key) ? k.bobot : 0), 0);
}

/** Hitung LACE. `lamaRawat` = hari (perkiraan s.d. rencana pulang bila ada). */
export function hitungLace(input: LaceInput, lamaRawat: number) {
  const L = poinLamaRawat(Math.max(0, Math.floor(lamaRawat)));
  const A = input.darurat ? 3 : 0;
  const charlson = skorCharlson(input.komorbid);
  const C = charlson >= 4 ? 5 : charlson;
  const E = Math.min(4, Math.max(0, input.kunjunganIgd ?? 0));
  const total = L + A + C + E;
  const lengkap = input.darurat !== null && input.kunjunganIgd !== null;
  const risiko: RisikoLace = total >= 10 ? "tinggi" : total >= 5 ? "sedang" : "rendah";
  return { L, A, C, E, charlson, total, lengkap, risiko };
}

// ── Edukasi (KE 3–6) ──────────────────────────────────────────────────────────

/** id dipertahankan (edu-01…12 sudah tersimpan di DB) — label diselaraskan KE 4. */
export const TOPIK_EDUKASI = [
  { id: "edu-01", topik: "Diagnosis, perjalanan penyakit & rencana asuhan", kategori: "Medis", esensial: true },
  { id: "edu-02", topik: "Tanda bahaya & kapan harus kembali ke IGD", kategori: "Medis", esensial: true },
  { id: "edu-03", topik: "Penggunaan obat yang aman & kepatuhan minum obat", kategori: "Obat", esensial: true },
  { id: "edu-04", topik: "Efek samping & interaksi obat–obat / obat–makanan", kategori: "Obat", esensial: false },
  { id: "edu-05", topik: "Diet & pedoman nutrisi", kategori: "Nutrisi", esensial: false },
  { id: "edu-06", topik: "Pembatasan cairan & pemantauan berat badan", kategori: "Nutrisi", esensial: false },
  { id: "edu-07", topik: "Aktivitas fisik aman & teknik rehabilitasi", kategori: "Rehabilitasi", esensial: false },
  { id: "edu-08", topik: "Perawatan di rumah & penggunaan alat medis yang aman", kategori: "Perawatan di rumah", esensial: false },
  { id: "edu-09", topik: "Jadwal kontrol & pemeriksaan lanjutan", kategori: "Tindak lanjut", esensial: true },
  { id: "edu-10", topik: "Cara memantau kondisi di rumah", kategori: "Perawatan di rumah", esensial: false },
  { id: "edu-11", topik: "Pelatihan pendamping (caregiver)", kategori: "Perawatan di rumah", esensial: false },
  { id: "edu-12", topik: "Gaya hidup sehat (rokok, alkohol, stres)", kategori: "Pencegahan", esensial: false },
  { id: "edu-13", topik: "Manajemen nyeri", kategori: "Perawatan di rumah", esensial: false },
  { id: "edu-14", topik: "Cuci tangan & pencegahan infeksi", kategori: "Pencegahan", esensial: false },
  { id: "edu-15", topik: "Dukungan lanjutan di komunitas (FKTP, Prolanis, PRB)", kategori: "Tindak lanjut", esensial: false },
] as const;

export const KATEGORI_EDUKASI = ["Medis", "Obat", "Nutrisi", "Rehabilitasi", "Perawatan di rumah", "Pencegahan", "Tindak lanjut"] as const;

export type Pemahaman = "Paham" | "Perlu Ulang" | "Tidak Paham";
export type StatusTopik = "belum" | "paham" | "ulang" | "tidak";

export function statusTopik(pemahamanTerakhir: Pemahaman | null): StatusTopik {
  if (!pemahamanTerakhir) return "belum";
  return pemahamanTerakhir === "Paham" ? "paham" : pemahamanTerakhir === "Perlu Ulang" ? "ulang" : "tidak";
}

// ── Kesiapan pulang (H-1 / hari pulang) ──────────────────────────────────────

/** Butir yang dulu manual tetapi kini dibaca otomatis dari rekam medis — diabaikan saat memuat snapshot lama. */
export const CHECKLIST_LAMA_OTOMATIS = new Set(["ck-01", "ck-02", "ck-03", "ck-04", "ck-06", "ck-07"]);

export type SyaratButir = "selalu" | "alatBantu" | "homecare" | "perluLengkap" | "rujukBalik" | "opsional";

/** Butir konfirmasi manual (petugas mencentang). */
export const BUTIR_MANUAL: { id: string; label: string; ket: string; syarat: SyaratButir }[] = [
  { id: "ck-11", label: "Ringkasan & instruksi pulang dijelaskan dan diterima tertulis", ket: "AKP 5 EP c · AKP 5.1 EP c", syarat: "selalu" },
  { id: "ck-14", label: "Akses infus / kateter / drain dilepas atau rencana perawatannya jelas", ket: "Keselamatan pasien", syarat: "selalu" },
  { id: "ck-05", label: "Transportasi pulang sudah siap", ket: "Kendaraan keluarga / ambulans terkonfirmasi", syarat: "selalu" },
  { id: "ck-12", label: "Pendamping sudah dilatih & siap merawat di rumah", ket: "Caregiver memahami perawatan", syarat: "perluLengkap" },
  { id: "ck-08", label: "Alat bantu tersedia di rumah", ket: "Sesuai kebutuhan dari asesmen", syarat: "alatBantu" },
  { id: "ck-09", label: "Home care sudah dijadwalkan", ket: "Perawatan luka / injeksi / fisioterapi rumah", syarat: "homecare" },
  { id: "ck-10", label: "FKTP / faskes lanjutan sudah diberi informasi", ket: "AKP 5 EP d · KE 6", syarat: "rujukBalik" },
  { id: "ck-13", label: "Barang pribadi & dokumen asli dikembalikan", ket: "Kartu identitas, hasil penunjang dari luar", syarat: "opsional" },
];

export interface KonteksSyarat {
  alatBantu: boolean;
  homecare: boolean;
  perluLengkap: boolean;
  rujukBalik: boolean;
}

export function butirWajib(syarat: SyaratButir, k: KonteksSyarat): boolean {
  switch (syarat) {
    case "selalu": return true;
    case "alatBantu": return k.alatBantu;
    case "homecare": return k.homecare;
    case "perluLengkap": return k.perluLengkap;
    case "rujukBalik": return k.rujukBalik;
    default: return false;
  }
}

// ── Tanggal (kunci hari lokal "YYYY-MM-DD", bukan toISOString) ──────────────

export function kunciHariLokal(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Selisih hari kalender antara dua kunci "YYYY-MM-DD" (b − a). */
export function selisihHari(a: string, b: string): number {
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86_400_000);
}
