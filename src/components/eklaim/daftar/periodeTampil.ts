// Turunan tampilan periode klaim (murni): komposisi alur per bulan, status batas ajuan, label bulan.
// Warna segmen tervalidasi (dataviz validate_palette, urutan bilah = urutan di bawah): emerald-700 · emerald-400 ·
// teal-600 · sky-400 — lolos lightness/chroma/CVD/normal-vision; kontras < 3:1 ditebus legenda berlabel + angka
// dan celah 2 px. "Belum diklaim" = sisa lintasan (abu netral), bukan warna kategori.

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { bulanDari, ringkasBulan, selisihHariKalender } from "@/lib/eklaim/periode";
import type { KandidatDTO, KlaimListItemDTO, KlaimTahap, PeriodeBulanDTO } from "@/lib/schemas/eklaim/klaim";
import { angka, kelompokDari } from "../shared/klaimLabel";

/**
 * Ringkasan satu bulan dari daftar yang sudah dimuat untuk bulan itu (cadangan: bulan di luar jendela
 * ringkasan C-A24, atau ringkasan gagal dimuat). Daftar bulan disaring server, jadi isinya utuh s.d. batas.
 */
export function bulanDariDaftar(
  bulan: string,
  kandidat: readonly KandidatDTO[],
  klaim: readonly KlaimListItemDTO[],
): PeriodeBulanDTO {
  return ringkasBulan(
    bulan,
    kandidat.map((k) => ({ bulan: k.tenggat.bulanLayanan, jenisRawat: k.jenisRawat, sudahPulang: k.pulangAt !== null })),
    klaim.map((k) => ({ bulan: k.tenggat.bulanLayanan, jenisRawat: k.jenisRawat, tahap: k.tahap, statusBpjs: k.statusBpjs })),
  );
}

/** Bulan yang sedang menyaring panel daftar (untuk keadaan kosong: tawarkan "semua bulan"). */
export interface PeriodePanel {
  label: string;
  onSemua: () => void;
}

export type SegmenPeriode = "terkirim" | "final" | "inacbg" | "idrg";

export const SEGMEN: readonly { kunci: SegmenPeriode; label: string; isi: string }[] = [
  { kunci: "terkirim", label: "Terkirim", isi: "bg-emerald-700" },
  { kunci: "final", label: "Siap kirim", isi: "bg-emerald-400" },
  { kunci: "inacbg", label: "INA-CBG", isi: "bg-teal-600" },
  { kunci: "idrg", label: "iDRG", isi: "bg-sky-400" },
];

export interface KomposisiBulan {
  /** Kunjungan JKN bulan ini = belum diklaim + klaim. */
  total: number;
  belum: number;
  belumPulang: number;
  seg: Record<SegmenPeriode, number>;
  /** Belum sampai ke BPJS = belum diklaim + klaim belum terkirim. */
  sisa: number;
  /** Persen terkirim (0–100, dibulatkan ke bawah agar 99,6 % tidak tampil 100 %). */
  persen: number;
  /** Pending + tidak layak dari verifikator BPJS. */
  dikembalikan: number;
  ri: number;
  rj: number;
}

export function komposisi(b: PeriodeBulanDTO): KomposisiBulan {
  const seg: Record<SegmenPeriode, number> = { terkirim: 0, final: 0, inacbg: 0, idrg: 0 };
  for (const [t, n] of Object.entries(b.klaim.perTahap)) seg[kelompokDari(t as KlaimTahap)] += n ?? 0;
  const total = b.kandidat.total + b.klaim.total;
  return {
    total,
    belum: b.kandidat.total,
    belumPulang: b.kandidat.belumPulang,
    seg,
    sisa: total - seg.terkirim,
    persen: total > 0 ? Math.floor((seg.terkirim / total) * 100) : 0,
    dikembalikan: (b.klaim.perStatusBpjs.Pending ?? 0) + (b.klaim.perStatusBpjs.TidakLayak ?? 0),
    ri: b.kandidat.ri + b.klaim.ri,
    rj: b.kandidat.rj + b.klaim.rj,
  };
}

/** Jumlahkan beberapa bulan (tampilan "Semua bulan"). */
export function gabungBulan(daftar: readonly PeriodeBulanDTO[]): PeriodeBulanDTO | null {
  if (daftar.length === 0) return null;
  const tambah = <K extends string>(a: Partial<Record<K, number>>, b: Partial<Record<K, number>>) => {
    const r: Partial<Record<K, number>> = { ...a };
    for (const [k, n] of Object.entries(b) as [K, number][]) r[k] = (r[k] ?? 0) + n;
    return r;
  };
  return daftar.slice(1).reduce<PeriodeBulanDTO>(
    (s, b) => ({
      ...s,
      kandidat: {
        total: s.kandidat.total + b.kandidat.total,
        ri: s.kandidat.ri + b.kandidat.ri,
        rj: s.kandidat.rj + b.kandidat.rj,
        belumPulang: s.kandidat.belumPulang + b.kandidat.belumPulang,
      },
      klaim: {
        total: s.klaim.total + b.klaim.total,
        ri: s.klaim.ri + b.klaim.ri,
        rj: s.klaim.rj + b.klaim.rj,
        perTahap: tambah(s.klaim.perTahap, b.klaim.perTahap),
        perStatusBpjs: tambah(s.klaim.perStatusBpjs, b.klaim.perStatusBpjs),
      },
    }),
    daftar[0],
  );
}

// ── Status batas ajuan ───────────────────────────────────────

export type KeadaanPeriode = "berjalan" | "tuntas" | "lewat" | "kedaluwarsa" | "mendesak" | "terbuka" | "kosong";

export interface StatusPeriode {
  keadaan: KeadaanPeriode;
  nada: BadgeTone;
  /** Label singkat (badge / lini bulan). */
  label: string;
  /** Kalimat lengkap (kartu periode). */
  ket: string;
  /** Sisa hari ke batas ajuan (negatif = lewat). */
  sisaHari: number;
}

/** Sisa hari ≤ ini = mendesak (amber), sama dengan nada tenggat per baris. */
const HARI_MENDESAK = 7;

export function statusPeriode(b: PeriodeBulanDTO, k: KomposisiBulan, hariIni: string): StatusPeriode {
  const sisaHari = selisihHariKalender(hariIni, b.batasAjuan);
  const berjalan = b.bulan === bulanDari(hariIni);
  const kedaluwarsa = hariIni >= b.kedaluwarsaMulai;
  if (k.total === 0) {
    return { keadaan: "kosong", nada: "slate", label: "Tanpa kunjungan", ket: "Belum ada kunjungan JKN ber-SEP di bulan ini.", sisaHari };
  }
  if (k.sisa === 0) {
    return { keadaan: "tuntas", nada: "emerald", label: "Tuntas", ket: `Semua ${angka(k.total)} klaim sudah terkirim ke BPJS.`, sisaHari };
  }
  if (kedaluwarsa) {
    return {
      keadaan: "kedaluwarsa",
      nada: "rose",
      label: `${angka(k.sisa)} kedaluwarsa`,
      ket: `${angka(k.sisa)} kunjungan belum terkirim dan sudah melewati masa kedaluwarsa klaim.`,
      sisaHari,
    };
  }
  if (berjalan) {
    return {
      keadaan: "berjalan",
      nada: "sky",
      label: "Berjalan",
      ket: `Bulan layanan masih berlangsung — ${angka(k.sisa)} belum terkirim.`,
      sisaHari,
    };
  }
  if (sisaHari < 0) {
    return {
      keadaan: "lewat",
      nada: "rose",
      label: `Lewat ${angka(-sisaHari)} hari`,
      ket: `Lewat batas ajuan ${angka(-sisaHari)} hari — ${angka(k.sisa)} kunjungan belum terkirim.`,
      sisaHari,
    };
  }
  const kapan = sisaHari === 0 ? "hari ini" : `${angka(sisaHari)} hari lagi`;
  return {
    keadaan: sisaHari <= HARI_MENDESAK ? "mendesak" : "terbuka",
    nada: sisaHari <= HARI_MENDESAK ? "amber" : "slate",
    label: sisaHari === 0 ? "Batas hari ini" : `${angka(sisaHari)} hari lagi`,
    ket: `Batas ajuan ${kapan} — ${angka(k.sisa)} kunjungan belum terkirim.`,
    sisaHari,
  };
}

/** Teks status bernada (kontras ≥ 4,5:1 di atas putih / slate-50). */
export const TEKS_NADA: Partial<Record<BadgeTone, string>> = {
  rose: "text-rose-700",
  amber: "text-amber-800",
  emerald: "text-emerald-700",
  sky: "text-sky-800",
};

// ── Rentang pilihan ──────────────────────────────────────────

/** Tahun paling awal yang bisa dipilih = tahun berjalan − ini (klaim lebih lama sudah lama kedaluwarsa). */
export const TAHUN_MUNDUR = 2;

/** Bulan paling awal yang bisa dipilih ("YYYY-01"). */
export const bulanPalingAwal = (hariIni: string) => `${Number(hariIni.slice(0, 4)) - TAHUN_MUNDUR}-01`;

// ── Label ────────────────────────────────────────────────────

const BULAN_PENDEK = new Intl.DateTimeFormat("id-ID", { month: "short" });
const BULAN_PANJANG = new Intl.DateTimeFormat("id-ID", { month: "long" });
const TGL_PANJANG = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

/** "YYYY-MM-DD" tanggal kalender → "10 Jul 2027" (dibaca lokal, tidak digeser zona). */
export function tanggalPanjang(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return TGL_PANJANG.format(new Date(y, m - 1, d));
}

/** "2027-06" → { bulan: "Jun", tahun: "2027" }. */
export function bulanPendek(ym: string): { bulan: string; tahun: string } {
  const [y, m] = ym.split("-").map(Number);
  return { bulan: BULAN_PENDEK.format(new Date(y, m - 1, 1)), tahun: String(y) };
}

/** Indeks bulan 1–12 → "Juni". */
export const namaBulan = (m: number) => BULAN_PANJANG.format(new Date(2000, m - 1, 1));
