// segmenRawat — riwayat ruangan kunjungan/episode → hari rawat per kelas kamar (MURNI, tanpa DB).
//
// SATU aturan untuk tagihan akomodasi (billing) dan E-Klaim (`icu_los`, `upgrade_class_los`, kategori
// `tarif_rs` akomodasi), supaya hari ICU di klaim selalu sama dengan tagihan:
//   • Segmen = kelas awal kunjungan + tiap mutasi Selesai (batas = waktu konfirmasi pindah). Kelas awal
//     diambil dari `dariKelas` mutasi pertama — `kunjungan.kelas` sudah ditimpa kelas ruangan terakhir.
//   • Hari rawat = sensus 24.00 jam RS: tiap tengah malam yang dilewati = 1 hari untuk kelas tempat pasien
//     berada saat itu (setara "hari masuk dihitung, hari pulang tidak"). Masuk & pulang di hari yang sama
//     = 1 hari, untuk kelas terakhir.
//   • Segmen intensif (semua JENIS_INTENSIF) yang tidak melewati tengah malam tetap 1 hari — diambil dari
//     hari ruangan non-intensif terdekat, sehingga jumlah hari tetap = lama rawat (E-Klaim E2013: icu_los ≤ LOS).
//
// Apakah HCU ikut dihitung hari ICU di klaim = kebijakan Konfigurasi E-Klaim (`hcuDihitungIcu`), bukan
// urusan modul ini; di sini HCU hanya kelas kamar intensif.

import { ruangIntensif } from "@/lib/ruangan/jenisRuangan";
import { rsDayKey, rsStartOfDay } from "@/lib/time/rsTime";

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

const JEDA_ADMISI_MS = DAY_MS;

export const terputus = (selesai: Date | null | undefined, berikutnya: Date): selesai is Date =>
  !!selesai && berikutnya.getTime() - selesai.getTime() >= JEDA_ADMISI_MS;

export function segmenEpisode(
  anggota: readonly { id: string; waktuKunjungan: Date; selesaiAt?: Date | null; kelas: string | null }[],
  mutasi: ReadonlyMap<string, readonly MutasiKelas[]>,
  pulang: Date | null,
): Segmen[] {
  if (!pulang || anggota.length === 0) return [];
  const seg: Segmen[] = [];
  anggota.forEach((a, i) => {
    const lanjut = i + 1 < anggota.length ? anggota[i + 1].waktuKunjungan : pulang;
    const jeda = i + 1 < anggota.length && terputus(a.selesaiAt, lanjut) ? a.selesaiAt : null;
    seg.push(...susunSegmen({ mulai: a.waktuKunjungan, selesai: jeda ?? lanjut, kelasKini: a.kelas, mutasi: mutasi.get(a.id) ?? [] }));
    if (jeda) seg.push({ kelas: null, mulai: jeda, selesai: lanjut });
  });
  return rapikan(seg);
}

/** Indeks segmen tempat pasien berada pada instan `t` (segmen terakhir yang sudah dimulai). */
function segmenPada(seg: readonly Segmen[], t: Date): number {
  let idx = 0;
  for (let i = 0; i < seg.length; i++) if (seg[i].mulai <= t) idx = i;
  return idx;
}

interface HariSegmen {
  tanggal: string;
  seg: number;
  sensus: Date | null;
  minimum?: true;
}

function bagiHari(seg: readonly Segmen[], tz?: string): HariSegmen[] {
  if (seg.length === 0) return [];
  const awal = rsDayKey(seg[0].mulai, tz);
  const akhir = rsDayKey(seg[seg.length - 1].selesai, tz);
  const n = Math.round((keyKeUtc(akhir) - keyKeUtc(awal)) / DAY_MS);

  const hari: HariSegmen[] = [];
  if (n <= 0) {
    hari.push({ tanggal: awal, seg: seg.length - 1, sensus: null });
  } else {
    for (let i = 0; i < n; i++) {
      const sensus = rsStartOfDay(geserHari(awal, i + 1), tz);
      hari.push({ tanggal: geserHari(awal, i), seg: sensus ? segmenPada(seg, sensus) : seg.length - 1, sensus });
    }
  }

  // Segmen intensif tanpa hari sensus → pinjam 1 hari dari hari non-intensif terdekat (HCU terakhir).
  const intensif = seg
    .map((s, i) => ({ s, i }))
    .filter(({ s, i }) => ruangIntensif(s.kelas) && !hari.some((h) => h.seg === i))
    .sort((a, b) => Number(a.s.kelas === "HCU") - Number(b.s.kelas === "HCU") || a.s.mulai.getTime() - b.s.mulai.getTime());
  for (const { s, i } of intensif) {
    const target = rsDayKey(s.mulai, tz);
    const kandidat = hari
      .map((h, j) => ({ h, j }))
      .filter(({ h }) => !h.minimum && !ruangIntensif(seg[h.seg].kelas));
    if (kandidat.length === 0) continue;
    const jarak = (t: string) => Math.abs(keyKeUtc(t) - keyKeUtc(target));
    kandidat.sort((a, b) => jarak(a.h.tanggal) - jarak(b.h.tanggal) || a.j - b.j);
    const pilih = kandidat[0].h;
    pilih.seg = i;
    pilih.minimum = true;
  }

  return hari;
}

const keHariRawat = (seg: readonly Segmen[]) => (h: HariSegmen): HariRawat => ({
  tanggal: h.tanggal,
  kelas: seg[h.seg].kelas,
  ...(h.minimum ? { minimum: true as const } : {}),
});

/** Alokasi hari rawat per kelas (sensus 24.00 + minimum 1 hari segmen intensif). */
export function alokasiHari(seg: readonly Segmen[], tz?: string): HariRawat[] {
  return bagiHari(seg, tz).map(keHariRawat(seg));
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

export interface KunjunganRawat {
  id: string;
  waktuKunjungan: Date;
  selesaiAt: Date | null;
  kelas: string | null;
}

export interface RangkaianRawat {
  igd?: KunjunganRawat | null;
  rawatInap?: KunjunganRawat | null;
  menungguAdmisi?: boolean;
}

export function hariRawatRangkaian(
  { igd, rawatInap, menungguAdmisi = false }: RangkaianRawat,
  mutasi: ReadonlyMap<string, readonly MutasiKelas[]>,
  kini: Date = new Date(),
  tz?: string,
): Map<string, HariRawat[]> {
  if (igd && rawatInap && terputus(igd.selesaiAt, rawatInap.waktuKunjungan)) {
    return new Map([...hariRawatRangkaian({ igd }, mutasi, kini, tz), ...hariRawatRangkaian({ rawatInap }, mutasi, kini, tz)]);
  }
  const hasil = new Map<string, HariRawat[]>();
  if (rawatInap) hasil.set(rawatInap.id, hariRawatKunjungan(rawatInap, mutasi.get(rawatInap.id) ?? [], kini, tz));
  if (!igd) return hasil;

  const sampai = rawatInap ? rawatInap.waktuKunjungan : (igd.selesaiAt ?? kini);
  const segmenIgd = segmenEpisode([igd], mutasi, sampai);
  if (!segmenIgd.some((s) => ruangIntensif(s.kelas))) return hasil.set(igd.id, []);

  const seg = rawatInap ? segmenEpisode([igd, rawatInap], mutasi, rawatInap.selesaiAt ?? kini) : segmenIgd;
  const hari = bagiHari(seg, tz);
  const malamDiIgd = (h: HariSegmen) => !h.minimum && h.sensus !== null && (!rawatInap || h.sensus < rawatInap.waktuKunjungan);
  const milikIgd = rawatInap || menungguAdmisi ? malamDiIgd : () => true;

  hasil.set(igd.id, hari.filter((h) => milikIgd(h) && ruangIntensif(seg[h.seg].kelas)).map(keHariRawat(seg)));
  if (rawatInap) hasil.set(rawatInap.id, hari.filter((h) => !milikIgd(h)).map(keHariRawat(seg)));
  return hasil;
}

/** Jumlah hari per kelas. */
export function hariPerKelas(hari: readonly HariRawat[]): Map<string | null, number> {
  const m = new Map<string | null, number>();
  for (const h of hari) m.set(h.kelas, (m.get(h.kelas) ?? 0) + 1);
  return m;
}
