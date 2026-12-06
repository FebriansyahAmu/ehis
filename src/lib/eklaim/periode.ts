// Periode klaim = BULAN LAYANAN (bulan tanggal pulang; tanggal masuk bila belum pulang) — satuan kerja
// pengajuan klaim JKN: batas ajuan, kedaluwarsa, kirim kolektif `send_claim` per rentang tanggal pulang
// (date_type=1, C-M22), dan hasil verifikasi/pembayaran BPJS semuanya per bulan.
// Murni & isomorfik (server + browser): masukan berupa teks kalender RS ("YYYY-MM-DD" / "YYYY-MM") yang sudah
// dihitung di zona RS oleh pemanggil — modul ini tidak membaca jam maupun zona waktu.

import type { JenisRawat, KlaimTahap, PeriodeBulanDTO, PeriodeDTO, StatusBpjs } from "@/lib/schemas/eklaim/klaim";

/** Batas ajuan = tanggal ini pada bulan sesudah bulan layanan (EG-27 — angka pasti menunggu PRD Q-E13). */
export const BATAS_AJUAN_TANGGAL = 10;

/** Klaim kedaluwarsa sesudah sekian bulan dari pelayanan (EG-27 / Q-E13). */
export const KEDALUWARSA_BULAN = 6;

/** Jendela ringkasan periode: bulan berjalan + bulan-bulan yang klaimnya belum kedaluwarsa. */
export const JENDELA_BULAN = KEDALUWARSA_BULAN + 1;

const BULAN_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const TANGGAL_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** "YYYY-MM" valid. */
export const isBulan = (v: unknown): v is string => typeof v === "string" && BULAN_RE.test(v);

/** "YYYY-MM-DD" (bentuk saja). */
export const isTanggal = (v: unknown): v is string => typeof v === "string" && TANGGAL_RE.test(v);

const dua = (n: number) => String(n).padStart(2, "0");

function pecah(ym: string): [number, number] {
  const [y, m] = ym.split("-").map(Number);
  return [y, m];
}

/** Geser bulan sebanyak `n` (negatif = mundur). */
export function geserBulan(ym: string, n: number): string {
  const [y, m] = pecah(ym);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${dua((i % 12) + 1)}`;
}

/** "YYYY-MM-DD" → "YYYY-MM". */
export const bulanDari = (tanggal: string) => tanggal.slice(0, 7);

/** Batas ajuan & awal kedaluwarsa satu bulan layanan (kalender RS, "YYYY-MM-DD"). */
export function tenggatBulan(ym: string): { batasAjuan: string; kedaluwarsaMulai: string } {
  return {
    batasAjuan: `${geserBulan(ym, 1)}-${dua(BATAS_AJUAN_TANGGAL)}`,
    kedaluwarsaMulai: `${geserBulan(ym, KEDALUWARSA_BULAN)}-01`,
  };
}

/**
 * Bulan yang sedang diajukan: sampai batas ajuan bulan lalu (tgl 1–10) yang dikejar adalah bulan lalu;
 * sesudahnya bulan berjalan. Dipakai sebagai periode bawaan Daftar Klaim.
 */
export function bulanPengajuan(hariIni: string): string {
  const ini = bulanDari(hariIni);
  const tanggal = Number(hariIni.slice(8, 10));
  return tanggal <= BATAS_AJUAN_TANGGAL ? geserBulan(ini, -1) : ini;
}

/** Bulan-bulan jendela ringkasan, terbaru dulu (bulan berjalan … `n − 1` bulan sebelumnya). */
export function jendelaBulan(hariIni: string, n: number = JENDELA_BULAN): string[] {
  const ini = bulanDari(hariIni);
  return Array.from({ length: n }, (_, i) => geserBulan(ini, -i));
}

/** Selisih hari kalender b − a untuk dua "YYYY-MM-DD" (tanpa zona). */
export function selisihHariKalender(a: string, b: string): number {
  const t = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((t(b) - t(a)) / 86_400_000);
}

// ── Ringkasan per bulan ──────────────────────────────────────

/** Fakta minimal per episode/klaim untuk menghitung ringkasan — sama di server (DB) dan simulasi browser. */
export interface FaktaKandidatPeriode {
  bulan: string;
  jenisRawat: JenisRawat;
  sudahPulang: boolean;
}

export interface FaktaKlaimPeriode {
  bulan: string;
  jenisRawat: JenisRawat;
  tahap: KlaimTahap;
  statusBpjs: StatusBpjs | null;
}

function bulanKosong(bulan: string): PeriodeBulanDTO {
  return {
    bulan,
    ...tenggatBulan(bulan),
    kandidat: { total: 0, ri: 0, rj: 0, belumPulang: 0 },
    klaim: { total: 0, ri: 0, rj: 0, perTahap: {}, perStatusBpjs: {} },
  };
}

/** Hitung fakta ke dalam bulan-bulan yang ada di `per`; fakta bulan lain diabaikan. */
function hitung(
  per: ReadonlyMap<string, PeriodeBulanDTO>,
  kandidat: readonly FaktaKandidatPeriode[],
  klaim: readonly FaktaKlaimPeriode[],
): void {
  for (const f of kandidat) {
    const r = per.get(f.bulan)?.kandidat;
    if (!r) continue;
    r.total += 1;
    if (f.jenisRawat === "RI") r.ri += 1;
    else r.rj += 1;
    if (!f.sudahPulang) r.belumPulang += 1;
  }
  for (const f of klaim) {
    const r = per.get(f.bulan)?.klaim;
    if (!r) continue;
    r.total += 1;
    if (f.jenisRawat === "RI") r.ri += 1;
    else r.rj += 1;
    r.perTahap[f.tahap] = (r.perTahap[f.tahap] ?? 0) + 1;
    if (f.statusBpjs) r.perStatusBpjs[f.statusBpjs] = (r.perStatusBpjs[f.statusBpjs] ?? 0) + 1;
  }
}

/** Ringkasan jendela periode dari fakta episode belum diklaim + klaim. Fakta di luar jendela diabaikan. */
export function ringkasPeriode(
  hariIni: string,
  kandidat: readonly FaktaKandidatPeriode[],
  klaim: readonly FaktaKlaimPeriode[],
  terpotong = false,
): PeriodeDTO {
  const daftar = jendelaBulan(hariIni);
  const per = new Map(daftar.map((b) => [b, bulanKosong(b)]));
  hitung(per, kandidat, klaim);
  return { hariIni, bulanPengajuan: bulanPengajuan(hariIni), bulan: daftar.map((b) => per.get(b)!), terpotong };
}

/**
 * Ringkasan SATU bulan dari fakta — dipakai klien untuk bulan di luar jendela (atau saat ringkasan C-A24 gagal
 * dimuat) dengan fakta dari daftar bulan itu yang sudah dimuat.
 */
export function ringkasBulan(
  bulan: string,
  kandidat: readonly FaktaKandidatPeriode[],
  klaim: readonly FaktaKlaimPeriode[],
): PeriodeBulanDTO {
  const per = new Map([[bulan, bulanKosong(bulan)]]);
  hitung(per, kandidat, klaim);
  return per.get(bulan)!;
}
