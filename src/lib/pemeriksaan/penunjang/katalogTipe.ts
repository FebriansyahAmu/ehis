// Katalog form Pemeriksaan Penunjang (non-Lab/Rad) — DEKLARATIF & MURNI (tanpa React/Prisma).
// Satu sumber untuk: render form (FE), validasi isian (server), ringkasan narasi & nilai turunan.
// Isian disimpan sebagai `data` JSONB { versi, isian: Record<key, Nilai> } di medicalrecord.pemeriksaan_penunjang.

/** Nada klinis sebuah opsi / nilai turunan. `kritis` = lapor DPJP segera (SKP 2). */
export type Nada = "normal" | "waspada" | "abnormal" | "kritis" | "info";

export interface Opsi {
  v: string;
  label: string;
  nada?: Nada;
}

export interface KonteksPasien {
  umur?: number;
  jk?: "L" | "P";
}

/** Nilai satu isian. Tabel = daftar baris (kolom → angka/teks). */
export type NilaiBaris = Record<string, number | string>;
export type Nilai = number | string | string[] | NilaiBaris[];
export type Isian = Record<string, Nilai>;

interface DasarIsian {
  key: string;
  label: string;
  /** Teks bantuan singkat (nilai normal, cara ukur) — ditautkan aria-describedby. */
  bantuan?: string;
  /** Lebar di grid 6 kolom (bawaan 2). */
  lebar?: 1 | 2 | 3 | 6;
  /** Tampil hanya bila kondisi terpenuhi; isian tersembunyi DIBUANG saat simpan. */
  tampil?: (d: Isian) => boolean;
}

export interface IsianAngka extends DasarIsian {
  tipe: "angka";
  satuan?: string;
  min: number;
  max: number;
  desimal?: number;
  /** Rentang normal (inklusif) — bisa bergantung jenis kelamin. Di luar rentang → nada waspada. */
  normal?: { min?: number; max?: number } | ((k: KonteksPasien) => { min?: number; max?: number } | undefined);
}

export interface IsianPilih extends DasarIsian {
  tipe: "pilih";
  opsi: Opsi[];
}

export interface IsianMulti extends DasarIsian {
  tipe: "multi";
  opsi: Opsi[];
  /** Opsi yang meniadakan opsi lain (mis. "Tidak ada"). */
  eksklusif?: string;
}

export interface IsianTeks extends DasarIsian {
  tipe: "teks";
  baris?: number;
  maks?: number;
  placeholder?: string;
}

export type KolomTabel = IsianAngka | IsianPilih | IsianTeks;

export interface IsianTabel extends DasarIsian {
  tipe: "tabel";
  kolom: KolomTabel[];
  maksBaris: number;
  /** Label tombol tambah baris. */
  labelTambah: string;
}

export type DefIsian = IsianAngka | IsianPilih | IsianMulti | IsianTeks | IsianTabel;

export interface Seksi {
  id: string;
  judul: string;
  ket?: string;
  /** Widget khusus di atas isian (mis. audiogram). */
  widget?: "audiogram";
  isian: DefIsian[];
}

export interface Turunan {
  label: string;
  nilai: string;
  nada: Nada;
  ket?: string;
}

export type Kategori = "normal" | "borderline" | "abnormal";

export interface FormPenunjang {
  jenis: string;
  judul: string;
  singkat: string;
  deskripsi: string;
  /** Acuan standar yang dipakai form (ditampilkan sebagai sumber). */
  acuan: string[];
  seksi: Seksi[];
  /** Nilai turunan & penanda klinis yang dihitung dari isian. */
  hitung: (d: Isian, k: KonteksPasien) => Turunan[];
  /** Narasi hasil siap rekam medis dari isian. */
  ringkas: (d: Isian, k: KonteksPasien) => string;
}

export const VERSI_DATA = 1;
