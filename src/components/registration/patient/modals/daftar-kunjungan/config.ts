// Konfigurasi & tipe dialog "Daftarkan kunjungan" (dasbor pasien registrasi).
//
// Komposisi warna: aksen dialog = emerald (pilihan terpilih, tombol utama, langkah aktif). Unit hanya
// memberi warna kotak ikon yang lembut (rose IGD · sky rawat jalan · emerald rawat inap) sebagai
// penanda identitas. Semantik lintas langkah: amber = perlu perhatian, rose = galat, emerald = beres.

import { AlertCircle, BedDouble, Stethoscope, type LucideIcon } from "lucide-react";
import type { TipePenjamin } from "@/lib/data";
import type { IcdOption } from "@/components/registration/kunjungan/Tabs/rujukan/rujukanTypes";
import type { PenjaminType } from "@/components/registration/kunjungan/Tabs/penjamin/penjaminConfig";

export type UnitDaftar = "IGD" | "Rawat Jalan" | "Rawat Inap";
export type TriaseLevel = 1 | 2 | 3 | 4;

export interface UnitOpt {
  id: UnitDaftar;
  label: string;
  sub: string;
  icon: LucideIcon;
  /** Kotak ikon (latar + warna ikon). */
  ikon: string;
}

export const UNIT_OPTS: readonly UnitOpt[] = [
  { id: "Rawat Jalan", label: "Rawat jalan", sub: "Poliklinik & konsultasi", icon: Stethoscope, ikon: "bg-sky-50 text-sky-700" },
  { id: "IGD", label: "IGD", sub: "Gawat darurat", icon: AlertCircle, ikon: "bg-rose-50 text-rose-700" },
  { id: "Rawat Inap", label: "Rawat inap", sub: "Bangsal · reservasi bed", icon: BedDouble, ikon: "bg-emerald-50 text-emerald-700" },
];

/** Triase IGD (P1–P4). `pilih` = gaya terpilih (latar + teks + cincin); `titik` = penanda warna. */
export const TRIASE_OPTS: readonly { value: TriaseLevel; kode: string; nama: string; titik: string; pilih: string }[] = [
  { value: 1, kode: "P1", nama: "Resusitasi", titik: "bg-rose-500", pilih: "data-[state=checked]:bg-rose-50 data-[state=checked]:text-rose-900 data-[state=checked]:ring-rose-400" },
  { value: 2, kode: "P2", nama: "Emergensi", titik: "bg-orange-500", pilih: "data-[state=checked]:bg-orange-50 data-[state=checked]:text-orange-900 data-[state=checked]:ring-orange-400" },
  { value: 3, kode: "P3", nama: "Urgen", titik: "bg-amber-400", pilih: "data-[state=checked]:bg-amber-50 data-[state=checked]:text-amber-900 data-[state=checked]:ring-amber-400" },
  { value: 4, kode: "P4", nama: "Semi-urgen", titik: "bg-emerald-500", pilih: "data-[state=checked]:bg-emerald-50 data-[state=checked]:text-emerald-900 data-[state=checked]:ring-emerald-400" },
];

export const triaseLabel = (t: TriaseLevel | null) => {
  const o = TRIASE_OPTS.find((x) => x.value === t);
  return o ? `${o.kode} · ${o.nama}` : "";
};

/** Cara masuk per unit — disimpan sebagai teks `kunjungan.caraMasuk` (tampil di riwayat dasbor). */
export const UNIT_API = {
  IGD: "IGD",
  "Rawat Jalan": "RawatJalan",
  "Rawat Inap": "RawatInap",
} as const satisfies Record<UnitDaftar, string>;

export const CARA_MASUK: Record<UnitDaftar, readonly string[]> = {
  "Rawat Jalan": ["Datang sendiri", "Rujukan FKTP", "Rujukan RS lain", "Kontrol ulang"],
  IGD: ["Datang sendiri", "Diantar ambulans", "Rujukan FKTP", "Rujukan RS lain"],
  "Rawat Inap": ["Dari IGD", "Dari poli", "Terencana (elektif)"],
};

export const isBpjs = (t: TipePenjamin): boolean => t === "BPJS_Non_PBI" || t === "BPJS_PBI";

// Hak kelas BPJS ("1"/"2"/"3") → RIKelas (untuk bandingkan dgn kelas kamar & basis tagihan titipan).
export const HAK_TO_RIKELAS: Record<string, "Kelas_1" | "Kelas_2" | "Kelas_3"> = {
  "1": "Kelas_1", "2": "Kelas_2", "3": "Kelas_3",
};

export const RIKELAS_LABEL: Record<string, string> = {
  VIP: "VIP", Kelas_1: "Kelas 1", Kelas_2: "Kelas 2", Kelas_3: "Kelas 3",
  ICU: "ICU", HCU: "HCU", Isolasi: "Isolasi",
};

// ── State form ──────────────────────────────────────────────
export interface KunjunganForm {
  unit: UnitDaftar;
  tanggal: string;
  /** Jam dinding RS "HH:mm" (server mengubahnya ke instan via RS_TIMEZONE). */
  jam: string;
  caraMasuk: string;
  keluhan: string;
  /** Triase IGD — opsional (boleh ditentukan perawat IGD saat penilaian). */
  triase: TriaseLevel | null;
  /** IGD — triase pra-pendaftaran yang ditautkan (medicalrecord.triase tanpa kunjungan). */
  triaseId?: string;
  /** Ringkasan triase tertaut (tampilan saja). */
  triaseKet?: string;
  /** Poli tujuan (RJ) — NAMA poli (kontrak `kunjungan.poli`, dibaca worklist). */
  poli: string;
  /** Location id poli terpilih (RJ) → `ruanganId` + roster dokter poli. */
  poliRuanganId: string;
  /** Paket layanan (RJ, opsional) → Kunjungan.paketLayananId. */
  paketId?: string;
  /** Nama paket terpilih — hanya untuk ringkasan (tidak dikirim). */
  paketNama?: string;
  /** Kelas KAMAR ruangan RI terpilih (RIKelas) → `kunjungan.kelas`. */
  kelasKamar: string;
  /** Ruangan IGD / bangsal RI (master Location id). */
  ruanganId: string;
  ruanganNama: string;
  /** DPJP (master Dokter id) — dokter yang ditugaskan ke ruangan/poli terpilih. */
  dpjpId: string;
  dpjpNama: string;
  dokterPoliAda?: boolean;
  /** Bed RI yang direservasi saat daftar (master Bed id). */
  bedId: string;
  bedNama: string;
}

export interface PenjaminForm {
  /** Pilihan UI (4 jenis, sama dengan tab Ubah Penjamin). */
  jenis: PenjaminType;
  /** Enum kanonik yang dikirim ke server. */
  tipe: TipePenjamin;
  /** Asuransi: nama asuransi. */
  nama: string;
  /** Hak kelas BPJS ("1"/"2"/"3") — dari hasil cek kepesertaan. */
  kelas: "" | "1" | "2" | "3";
  noPolis: string;
  /** BPJS Ketenagakerjaan: No. KPJ (disimpan sebagai No. polis). */
  kpj: string;
}

/** Data SPRI (admisi RI dari worklist) — prefill SEP + peringatan DPJP berbeda. */
export interface SpriDpjpHint {
  nama: string;
  smf?: string | null;
  noReferensi?: string | null;
  diagKode?: string | null;
  diagNama?: string | null;
}

export type LangkahDaftar = "kunjungan" | "penjamin" | "rujukan" | "sep" | "periksa";

/** Satu kelompok ringkasan di langkah Periksa (tombol Ubah → `langkah`). */
export interface KelompokPeriksa {
  judul: string;
  langkah: LangkahDaftar;
  baris: { label: string; nilai: string }[];
}

export const LANGKAH_LABEL: Record<LangkahDaftar, string> = {
  kunjungan: "Kunjungan",
  penjamin: "Penjamin",
  rujukan: "Rujukan",
  sep: "Data SEP",
  periksa: "Periksa & daftarkan",
};

// Rujukan untuk SEP Rawat Jalan BPJS. `noRujukan` + `diagnosa` = data inti.
// source "masuk" = rujukan FKTP via BPJS · "kontrol" = kontrol pasca ranap (No. SEP terakhir).
export interface RujukanPick {
  source: "masuk" | "kontrol";
  noRujukan: string;
  diagnosa: IcdOption | null;
  /** Dari rujukan V-Claim terpilih → prefill data SEP (bebas diubah sesudahnya). */
  tglRujukan?: string;
  ppkRujukan?: string;
  asalRujukan?: "1" | "2";
}

export const SUMBER_RUJUKAN_LABEL: Record<RujukanPick["source"], string> = {
  masuk: "Rujukan masuk",
  kontrol: "Kontrol pasca rawat inap",
};

/** Keputusan kelas RI saat kamar ≠ hak kelas BPJS. */
export interface KelasDecision {
  titipan: boolean;
  alasan?: string;
}
