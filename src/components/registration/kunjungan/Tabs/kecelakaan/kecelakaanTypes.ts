import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { pasangPerubahan, samaIsi, type IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { KecelakaanDTO } from "@/lib/schemas/kecelakaan/kecelakaan";

// Tipe, kosakata pilihan & derivasi tab Data Kecelakaan. Vocab = enum server
// (lib/schemas/kecelakaan) — draft dikirim apa adanya ke POST /kunjungan/:id/kecelakaan.

// ─── Types ────────────────────────────────────────────────────

export type JenisKecelakaan = "kll" | "kerja" | "lainnya";

export type StatusKlaim = "belum" | "proses" | "selesai" | "ditolak";
export type StatusLP = "belum" | "proses" | "ada";
export type StatusKoordinasiJR = "belum" | "dijadwalkan" | "verifikasi";
export type StatusLaporanKk = "belum" | "proses" | "terkirim";
export type StatusPenjaminanKk = "menunggu" | "dijamin" | "ditolak";
export type LingkupKerja = "" | "tempat_kerja" | "dinas" | "pp";
export type PeranKendaraan = "Korban" | "Pelaku" | "Keterlibatan";

export interface KendaraanItem {
  jenis: string;
  noPol: string;
  peran: PeranKendaraan;
}

export interface KecelakaanDraft {
  jenis: JenisKecelakaan;
  tanggal: string; // YYYY-MM-DD | "" (tanggal kalender, tanpa zona)
  waktu: string; // HH:MM | "" (jam dinding)
  provinsi: string;
  lokasi: string;
  kronologi: string;
  mekanismeTrauma: string;
  // KLL
  statusLP: StatusLP;
  noLapPol: string;
  satuanPolisi: string;
  kendaraan: KendaraanItem[];
  penjaminLanjutan: string;
  statusKoordinasiJR: StatusKoordinasiJR;
  // KK (JKK / BPJS Ketenagakerjaan). penjaminBadan = derivasi server (tampilan saja di FE).
  namaPerusahaan: string;
  npp: string;
  noKpj: string;
  jenisPekerjaan: string;
  lokasiKerja: string;
  lingkupKerja: LingkupKerja;
  statusLaporanKk: StatusLaporanKk;
  isPlkk: boolean;
  penjaminBadan: string;
  statusPenjaminanKk: StatusPenjaminanKk;
  noJaminanKk: string;
  // Suplesi BPJS (perawatan lanjutan kecelakaan) → SEP.jaminan.penjamin.suplesi
  suplesi: boolean;
  noSepSuplesi: string;
  // Status klaim
  statusKlaim: StatusKlaim;
  nomorKlaim: string;
}

export type SetDraft = (perbarui: (kini: KecelakaanDraft) => KecelakaanDraft) => void;

export const DRAF_KECELAKAAN = jenisDraf<IsianBerdasar<KecelakaanDraft>>("kecelakaan", "Data kecelakaan");
export const KEPALA_KECELAKAAN = { judul: "Data Kecelakaan", keterangan: "Pelaporan & klaim kecelakaan untuk kunjungan" };

export const pasangKecelakaan = (isi: IsianBerdasar<KecelakaanDraft>, terbaru: KecelakaanDraft): KecelakaanDraft =>
  pasangPerubahan(isi, terbaru, [["jenis", "mekanismeTrauma"]]);

export const BLANK_DRAFT: KecelakaanDraft = {
  jenis: "kll",
  tanggal: "",
  waktu: "",
  provinsi: "",
  lokasi: "",
  kronologi: "",
  mekanismeTrauma: "",
  statusLP: "belum",
  noLapPol: "",
  satuanPolisi: "",
  kendaraan: [],
  penjaminLanjutan: "",
  statusKoordinasiJR: "belum",
  namaPerusahaan: "",
  npp: "",
  noKpj: "",
  jenisPekerjaan: "",
  lokasiKerja: "",
  lingkupKerja: "",
  statusLaporanKk: "belum",
  isPlkk: true,
  penjaminBadan: "",
  statusPenjaminanKk: "menunggu",
  noJaminanKk: "",
  suplesi: false,
  noSepSuplesi: "",
  statusKlaim: "belum",
  nomorKlaim: "",
};

// Batas panjang = skema server (UpsertKecelakaanInput) → maxLength di isian.
export const MAKS = {
  provinsi: 80,
  lokasi: 300,
  kronologi: 2000,
  noLapPol: 80,
  satuanPolisi: 120,
  kendaraan: 30,
  noPol: 20,
  namaPerusahaan: 200,
  npp: 40,
  noKpj: 40,
  lokasiKerja: 300,
  noJaminanKk: 60,
  noSepSuplesi: 40,
  nomorKlaim: 80,
} as const;

// ─── Pilihan (selalu terlihat, bukan dropdown) ────────────────

export const JENIS_KENDARAAN = [
  "Sepeda Motor",
  "Mobil / MPV / SUV",
  "Truk / Pickup",
  "Bus / Angkutan Umum",
  "Sepeda",
  "Kendaraan Berat",
  "Pejalan Kaki",
  "Lainnya",
] as const;

export const PERAN_KENDARAAN: readonly PeranKendaraan[] = ["Korban", "Pelaku", "Keterlibatan"];

export const MEKANISME_KLL = [
  "Tabrakan depan",
  "Tabrakan belakang",
  "Tabrakan samping",
  "Terserempet",
  "Terlempar dari kendaraan",
  "Terjatuh dari kendaraan",
  "Tertabrak (pejalan kaki)",
  "Lainnya",
] as const;

export const JENIS_PEKERJAAN = [
  "Teknisi / Mekanik",
  "Operator Mesin",
  "Buruh Pabrik",
  "Konstruksi / Bangunan",
  "Pengemudi / Sopir",
  "Pertanian / Perkebunan",
  "Pertambangan",
  "Perikanan / Kelautan",
  "Keamanan / Security",
  "Kesehatan / Medis",
  "Lainnya",
] as const;

export const MEKANISME_KK = [
  "Terjatuh dari ketinggian",
  "Tertimpa / terjepit benda",
  "Kontak bahan kimia berbahaya",
  "Kontak arus listrik",
  "Luka sayat / tusuk alat kerja",
  "Kebakaran / paparan panas",
  "Ledakan",
  "Kecelakaan lalu lintas (dinas / PP)",
  "Kekerasan fisik / pemerkosaan di tempat kerja", // kriteria baru Permenaker 1/2025
  "Penyakit akibat kerja (PAK)",
  "Lainnya",
] as const;

export const KATEGORI_LAINNYA = [
  "Jatuh / Terpeleset",
  "Luka Bakar (Non-Kerja)",
  "Kekerasan / KDRT",
  "Kecelakaan Olahraga",
  "Kecelakaan Rumah Tangga",
  "Tersedak / Aspirasi",
  "Tenggelam",
  "Sengatan Listrik (Non-Kerja)",
  "Gigitan Hewan",
  "Lainnya",
] as const;

/** Daftar mekanisme/kategori per jenis — dipakai saat ganti jenis (reset bila tak cocok). */
export const MEKANISME_PER_JENIS: Record<JenisKecelakaan, readonly string[]> = {
  kll: MEKANISME_KLL,
  kerja: MEKANISME_KK,
  lainnya: KATEGORI_LAINNYA,
};

// Lingkup kejadian kerja (JKK). PP/dinas berunsur lalu lintas → KLL_KK (Jasa Raharja ikut).
export const LINGKUP_KERJA_OPTS = [
  { value: "tempat_kerja", label: "Di tempat kerja", ket: "area/lingkungan kerja" },
  { value: "dinas", label: "Perjalanan dinas", ket: "tugas luar dari pemberi kerja" },
  { value: "pp", label: "Berangkat–pulang kerja", ket: "rute wajar rumah ↔ kerja" },
] as const;

// "-" = belum diketahui (disimpan ""; nilai radio kosong dihindari).
export const PENJAMIN_LANJUTAN_OPTS = [
  { value: "-", label: "Belum diketahui" },
  { value: "bpjs", label: "BPJS Kesehatan" },
  { value: "umum", label: "Umum / mandiri" },
  { value: "asuransi", label: "Asuransi swasta" },
] as const;

export const PENJAMIN_LANJUTAN_LABEL: Record<string, string> = {
  bpjs: "BPJS Kesehatan",
  umum: "Umum / mandiri",
  asuransi: "Asuransi swasta",
};

// ─── Status (label + nada badge; warna selalu disertai teks) ──

export interface OpsiStatus<T extends string> {
  value: T;
  label: string;
  tone: BadgeTone;
}

export const STATUS_LP: readonly OpsiStatus<StatusLP>[] = [
  { value: "belum", label: "Belum ada", tone: "slate" },
  { value: "proses", label: "Sedang diproses", tone: "amber" },
  { value: "ada", label: "Sudah ada", tone: "emerald" },
];

export const STATUS_JR: readonly OpsiStatus<StatusKoordinasiJR>[] = [
  { value: "belum", label: "Belum dihubungi", tone: "slate" },
  { value: "dijadwalkan", label: "Surveyor dijadwalkan", tone: "amber" },
  { value: "verifikasi", label: "Sudah diverifikasi", tone: "emerald" },
];

// Laporan Tahap I (Form KK1) — wajib maks 2×24 jam ke BPJS TK + Disnaker (Permenaker 5/2021 jo 1/2025).
export const STATUS_LAPORAN_KK: readonly OpsiStatus<StatusLaporanKk>[] = [
  { value: "belum", label: "Belum dilaporkan", tone: "slate" },
  { value: "proses", label: "Sedang disiapkan", tone: "amber" },
  { value: "terkirim", label: "Terkirim ke BPJS TK", tone: "emerald" },
];

// Hasil PENETAPAN penjaminan JKK oleh BPJS TK via e-PLKK (PMK 141/2018, bukan CoB).
export const STATUS_PENJAMINAN_KK: readonly OpsiStatus<StatusPenjaminanKk>[] = [
  { value: "menunggu", label: "Menunggu penetapan", tone: "amber" },
  { value: "dijamin", label: "Dijamin JKK", tone: "emerald" },
  { value: "ditolak", label: "Ditolak → JKN", tone: "rose" },
];

export const STATUS_KLAIM: readonly OpsiStatus<StatusKlaim>[] = [
  { value: "belum", label: "Belum diajukan", tone: "slate" },
  { value: "proses", label: "Dalam proses", tone: "amber" },
  { value: "selesai", label: "Selesai / dibayar", tone: "emerald" },
  { value: "ditolak", label: "Ditolak", tone: "rose" },
];

export function labelStatus<T extends string>(daftar: readonly OpsiStatus<T>[], v: T): OpsiStatus<T> {
  return daftar.find((o) => o.value === v) ?? daftar[0];
}

// ─── Provinsi (cadangan bila master wilayah tak terjangkau) ───
// 38 provinsi (Kepmendagri 2025) — sumber utama = master.Wilayah lewat GET /wilayah.
export const PROVINSI_LIST = [
  "Aceh", "Sumatera Utara", "Sumatera Barat", "Riau", "Kepulauan Riau", "Jambi",
  "Sumatera Selatan", "Kepulauan Bangka Belitung", "Bengkulu", "Lampung",
  "DKI Jakarta", "Jawa Barat", "Banten", "Jawa Tengah", "DI Yogyakarta", "Jawa Timur",
  "Bali", "Nusa Tenggara Barat", "Nusa Tenggara Timur",
  "Kalimantan Barat", "Kalimantan Tengah", "Kalimantan Selatan", "Kalimantan Timur", "Kalimantan Utara",
  "Sulawesi Utara", "Gorontalo", "Sulawesi Tengah", "Sulawesi Barat", "Sulawesi Selatan", "Sulawesi Tenggara",
  "Maluku", "Maluku Utara",
  "Papua", "Papua Barat", "Papua Barat Daya", "Papua Selatan", "Papua Tengah", "Papua Pegunungan",
] as const;

// ─── Derivasi penjamin kecelakaan ─────────────────────────────
// HARUS selaras server deriveLaka (kecelakaanService) — docs/KECELAKAAN-KERJA-JKK.md §4.
// KLL → Jasa Raharja ("1"). KK murni → BPJS TK ("2"). KK saat dinas/PP berunsur lalu lintas
// (ada kendaraan) → KLL_KK, JR + BPJS TK ("1,2"). Lainnya → bukan kecelakaan lalu lintas.

export type LakaLantas = "BKLL" | "KLL_BKK" | "KLL_KK" | "KK";

export function deriveLaka(
  jenis: JenisKecelakaan,
  lingkup: LingkupKerja,
  jumlahKendaraan: number,
): { lakaLantas: LakaLantas; penjamin: "1" | "2" | "1,2" | null } {
  if (jenis === "kll") return { lakaLantas: "KLL_BKK", penjamin: "1" };
  if (jenis === "kerja") {
    const laluLintas = (lingkup === "pp" || lingkup === "dinas") && jumlahKendaraan > 0;
    return laluLintas ? { lakaLantas: "KLL_KK", penjamin: "1,2" } : { lakaLantas: "KK", penjamin: "2" };
  }
  return { lakaLantas: "BKLL", penjamin: null };
}

export const LAKA_LABEL: Record<LakaLantas, string> = {
  BKLL: "Bukan kecelakaan lalu lintas",
  KLL_BKK: "Kecelakaan lalu lintas, bukan kecelakaan kerja",
  KLL_KK: "Kecelakaan lalu lintas sekaligus kecelakaan kerja",
  KK: "Kecelakaan kerja",
};

export const PENJAMIN_LABEL: Record<string, string> = {
  "1": "PT Jasa Raharja",
  "2": "BPJS Ketenagakerjaan (JKK)",
  "1,2": "Jasa Raharja + BPJS Ketenagakerjaan",
};

// ─── Draft ↔ DTO ──────────────────────────────────────────────
// Shape DTO identik draft (+ updatedAt) → salin per-field (tanpa updatedAt).
export function dtoToDraft(dto: KecelakaanDTO): KecelakaanDraft {
  return {
    jenis: dto.jenis,
    tanggal: dto.tanggal,
    waktu: dto.waktu,
    provinsi: dto.provinsi,
    lokasi: dto.lokasi,
    kronologi: dto.kronologi,
    mekanismeTrauma: dto.mekanismeTrauma,
    statusLP: dto.statusLP,
    noLapPol: dto.noLapPol,
    satuanPolisi: dto.satuanPolisi,
    kendaraan: dto.kendaraan.map((k) => ({ jenis: k.jenis, noPol: k.noPol, peran: k.peran })),
    penjaminLanjutan: dto.penjaminLanjutan,
    statusKoordinasiJR: dto.statusKoordinasiJR,
    namaPerusahaan: dto.namaPerusahaan,
    npp: dto.npp,
    noKpj: dto.noKpj,
    jenisPekerjaan: dto.jenisPekerjaan,
    lokasiKerja: dto.lokasiKerja,
    lingkupKerja: dto.lingkupKerja,
    statusLaporanKk: dto.statusLaporanKk,
    isPlkk: dto.isPlkk,
    penjaminBadan: dto.penjaminBadan,
    statusPenjaminanKk: dto.statusPenjaminanKk,
    noJaminanKk: dto.noJaminanKk,
    suplesi: dto.suplesi,
    noSepSuplesi: dto.noSepSuplesi,
    statusKlaim: dto.statusKlaim,
    nomorKlaim: dto.nomorKlaim,
  };
}

/** Bandingkan isi draft (tanpa penjaminBadan — derivasi server, bukan isian). */
export function samaDraft(a: KecelakaanDraft, b: KecelakaanDraft): boolean {
  return samaIsi({ ...a, penjaminBadan: "" }, { ...b, penjaminBadan: "" });
}
