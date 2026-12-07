// segmenRawat — riwayat ruangan kunjungan/episode → hari rawat per kelas kamar (MURNI, tanpa DB).
//
// SATU aturan untuk tagihan akomodasi (billing) dan E-Klaim (`icu_los`, `upgrade_class_los`, kategori
// `tarif_rs` akomodasi), supaya hari ICU di klaim selalu sama dengan tagihan:
//   • Segmen = kelas awal kunjungan + tiap mutasi Selesai (batas = waktu konfirmasi pindah). Kelas awal
//     diambil dari `dariKelas` mutasi pertama — `kunjungan.kelas` sudah ditimpa kelas ruangan terakhir.
//   • Hari rawat = sensus 24.00 jam RS: tiap tengah malam yang dilewati = 1 hari untuk kelas tempat pasien
//     berada saat itu (setara "hari masuk dihitung, hari pulang tidak"). Masuk & pulang di hari yang sama
//     = 1 hari, untuk kelas terakhir.
//   • Segmen intensif (ICU/HCU) yang tidak melewati tengah malam tetap 1 hari — diambil dari hari ruangan
//     non-intensif terdekat, sehingga jumlah hari tetap = lama rawat (E-Klaim E2013: icu_los ≤ LOS).
//
// Apakah HCU ikut dihitung hari ICU di klaim = kebijakan Konfigurasi E-Klaim (`hcuDihitungIcu`), bukan
// urusan modul ini; di sini HCU hanya kelas kamar intensif.

import { rsDayKey, rsStartOfDay } from "@/lib/time/rsTime";

export const KELAS_INTENSIF: ReadonlySet<string> = new Set(["ICU", "HCU"]);

/** Ruangan bertarif sendiri — ditagih menurut kelas ruangannya, bukan hak kelas (titipan). */
export const KELAS_KHUSUS: ReadonlySet<string> = new Set(["ICU", "HCU", "Isolasi"]);

export interface MutasiKelas {
  selesaiAt: Date;
  dariKelas: string | null;
  keKelas: string | null;
}

export interface Segmen {
  kelas: string | null;
  mulai: Date;
  selesai: Date;
}

export interface HariRawat {
  /** Tanggal kalender RS "YYYY-MM-DD" (hari masuk = hari ke-0). */
  tanggal: string;
  kelas: string | null;
  /** Hari ini dipindah ke segmen intensif yang tidak melewati tengah malam (minimum 1 hari). */
  minimum?: true;
}

const DAY_MS = 86_400_000;

const keyKeUtc = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const geserHari = (key: string, n: number) => new Date(keyKeUtc(key) + n * DAY_MS).toISOString().slice(0, 10);

/** Kelompokkan baris mutasi Selesai per kunjungan (baris tanpa `selesaiAt` diabaikan). */
export function kelompokkanMutasi(
  rows: readonly { kunjunganId: string; selesaiAt: Date | null; dariKelas: string | null; keKelas: string | null }[],
): Map<string, MutasiKelas[]> {
  const m = new Map<string, MutasiKelas[]>();
  for (const r of rows) {
    if (!r.selesaiAt) continue;
    const arr = m.get(r.kunjunganId) ?? [];
    arr.push({ selesaiAt: r.selesaiAt, dariKelas: r.dariKelas, keKelas: r.keKelas });
    m.set(r.kunjunganId, arr);
  }
  return m;
}

/** Gabungkan segmen berurutan berkelas sama; buang segmen nol-durasi di tengah. */
function rapikan(seg: Segmen[]): Segmen[] {
  const out: Segmen[] = [];
  for (const s of seg) {
    const prev = out[out.length - 1];
    if (prev && prev.kelas === s.kelas) prev.selesai = s.selesai;
    else if (!prev || s.selesai > s.mulai) out.push({ ...s });
  }
  return out;
}

/**
 * Segmen satu kunjungan. `kelasKini` = `kunjungan.kelas` (kelas ruangan terakhir) — dipakai sebagai kelas awal
 * hanya bila tidak ada mutasi. Mutasi di luar rentang [mulai, selesai] dijepit ke batasnya.
 */
export function susunSegmen(p: { mulai: Date; selesai: Date; kelasKini: string | null; mutasi: readonly MutasiKelas[] }): Segmen[] {
  const selesai = p.selesai < p.mulai ? p.mulai : p.selesai;
  const urut = [...p.mutasi].sort((a, b) => a.selesaiAt.getTime() - b.selesaiAt.getTime());
  let kelas = urut.length ? urut[0].dariKelas : p.kelasKini;
  let mulai = p.mulai;
  const seg: Segmen[] = [];
  for (const m of urut) {
    const t = m.selesaiAt < p.mulai ? p.mulai : m.selesaiAt > selesai ? selesai : m.selesaiAt;
    if (t > mulai) {
      seg.push({ kelas, mulai, selesai: t });
      mulai = t;
    }
    kelas = m.keKelas;
  }
  if (selesai > mulai || seg.length === 0) seg.push({ kelas, mulai, selesai });
  return rapikan(seg);
}

/** Segmen episode klaim: anggota urut waktu; tiap anggota berakhir saat anggota berikutnya mulai, terakhir = pulang. */
export function segmenEpisode(
  anggota: readonly { id: string; waktuKunjungan: Date; kelas: string | null }[],
  mutasi: ReadonlyMap<string, readonly MutasiKelas[]>,
  pulang: Date | null,
): Segmen[] {
  if (!pulang || anggota.length === 0) return [];
  const seg: Segmen[] = [];
  anggota.forEach((a, i) => {
    const akhir = i + 1 < anggota.length ? anggota[i + 1].waktuKunjungan : pulang;
    seg.push(...susunSegmen({ mulai: a.waktuKunjungan, selesai: akhir, kelasKini: a.kelas, mutasi: mutasi.get(a.id) ?? [] }));
  });
  return rapikan(seg);
}

/** Indeks segmen tempat pasien berada pada instan `t` (segmen terakhir yang sudah dimulai). */
function segmenPada(seg: readonly Segmen[], t: Date): number {
  let idx = 0;
  for (let i = 0; i < seg.length; i++) if (seg[i].mulai <= t) idx = i;
  return idx;
}

/** Alokasi hari rawat per kelas (sensus 24.00 + minimum 1 hari segmen intensif). */
export function alokasiHari(seg: readonly Segmen[], tz?: string): HariRawat[] {
  if (seg.length === 0) return [];
  const awal = rsDayKey(seg[0].mulai, tz);
  const akhir = rsDayKey(seg[seg.length - 1].selesai, tz);
  const n = Math.round((keyKeUtc(akhir) - keyKeUtc(awal)) / DAY_MS);

  const hari: { tanggal: string; seg: number; minimum?: true }[] = [];
  if (n <= 0) {
    hari.push({ tanggal: awal, seg: seg.length - 1 });
  } else {
    for (let i = 0; i < n; i++) {
      const sensus = rsStartOfDay(geserHari(awal, i + 1), tz);
      hari.push({ tanggal: geserHari(awal, i), seg: sensus ? segmenPada(seg, sensus) : seg.length - 1 });
    }
  }

  // Segmen intensif tanpa hari sensus → pinjam 1 hari dari hari non-intensif terdekat (ICU didahulukan).
  const intensif = seg
    .map((s, i) => ({ s, i }))
    .filter(({ s, i }) => s.kelas !== null && KELAS_INTENSIF.has(s.kelas) && !hari.some((h) => h.seg === i))
    .sort((a, b) => (a.s.kelas === "ICU" ? 0 : 1) - (b.s.kelas === "ICU" ? 0 : 1) || a.s.mulai.getTime() - b.s.mulai.getTime());
  for (const { s, i } of intensif) {
    const target = rsDayKey(s.mulai, tz);
    const kandidat = hari
      .map((h, j) => ({ h, j }))
      .filter(({ h }) => !h.minimum && !KELAS_INTENSIF.has(seg[h.seg].kelas ?? ""));
    if (kandidat.length === 0) continue;
    const jarak = (t: string) => Math.abs(keyKeUtc(t) - keyKeUtc(target));
    kandidat.sort((a, b) => jarak(a.h.tanggal) - jarak(b.h.tanggal) || a.j - b.j);
    const pilih = kandidat[0].h;
    pilih.seg = i;
    pilih.minimum = true;
  }

  return hari.map((h) => ({ tanggal: h.tanggal, kelas: seg[h.seg].kelas, ...(h.minimum ? { minimum: true as const } : {}) }));
}

/** Hari rawat satu kunjungan (dasar tagihan akomodasi & kategori `tarif_rs`). Kunjungan berjalan → s.d. `kini`. */
export function hariRawatKunjungan(
  k: { waktuKunjungan: Date; selesaiAt: Date | null; kelas: string | null },
  mutasi: readonly MutasiKelas[],
  kini: Date = new Date(),
  tz?: string,
): HariRawat[] {
  return alokasiHari(susunSegmen({ mulai: k.waktuKunjungan, selesai: k.selesaiAt ?? kini, kelasKini: k.kelas, mutasi }), tz);
}

/** Jumlah hari per kelas. */
export function hariPerKelas(hari: readonly HariRawat[]): Map<string | null, number> {
  const m = new Map<string | null, number>();
  for (const h of hari) m.set(h.kelas, (m.get(h.kelas) ?? 0) + 1);
  return m;
}
