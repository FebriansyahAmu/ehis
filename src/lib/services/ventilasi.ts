/**
 * Jam ventilasi mekanik INVASIF per episode klaim (EG-10) — MURNI, tanpa DB. Satu aturan untuk:
 *   • E-Klaim `ventilator{use_ind,start_dttm,stop_dttm}` + `ventilator_hour` (isianKlaim),
 *   • pra-cek kode ICD-9-CM 96.71 (< 96 jam berturut-turut) / 96.72 (≥ 96 jam) di kesiapan klaim,
 *   • ringkasan di tab Ventilator rekam medis.
 *
 * Aturan:
 *   - Hanya `Invasif` yang dihitung (NIV/CPAP/BiPAP = 93.90, bukan ventilator E-Klaim).
 *   - Episode dipotong ke rentang episode klaim [masuk, pulang]; yang masih berjalan dihitung sampai
 *     pulang (atau `kini` bila belum pulang) dan ditandai `berjalan`.
 *   - Episode yang tumpang-tindih / bersambung digabung → satu rentang "berturut-turut".
 *   - Jam = menit total ÷ 60 dibulatkan ke bawah; pemakaian > 0 menit minimal 1 jam.
 *   - E-Klaim menerima SATU rentang: mulai = awal rentang pertama, selesai = akhir rentang terakhir.
 */

export const JENIS_DIHITUNG = "Invasif";
/** Ambang 96.72: 96 jam berturut-turut atau lebih. */
export const AMBANG_9672_JAM = 96;

export interface EpisodeVentilasi {
  jenis: string;
  mulai: Date;
  selesai: Date | null;
}

export interface RentangVentilasi {
  mulai: Date;
  selesai: Date;
  menit: number;
}

export interface RingkasVentilasi {
  rentang: RentangVentilasi[];
  totalMenit: number;
  /** `ventilator_hour`. */
  jam: number;
  /** Jam rentang berturut-turut terpanjang (dasar 96.71/96.72). */
  terpanjangJam: number;
  mulai: Date | null;
  selesai: Date | null;
  /** Ada episode invasif yang belum dicatat selesai. */
  berjalan: boolean;
  /** Ada episode yang terpotong batas episode klaim (mulai sebelum masuk / selesai sesudah pulang). */
  terpotong: boolean;
}

const MENIT = 60_000;

export function jamDariMenit(menit: number): number {
  return menit <= 0 ? 0 : Math.max(1, Math.floor(menit / 60));
}

export function ringkasVentilasi(
  episode: readonly EpisodeVentilasi[],
  batas: { masuk: Date; pulang: Date | null },
  kini: Date = new Date(),
): RingkasVentilasi {
  const akhirBatas = batas.pulang ?? kini;
  let berjalan = false;
  let terpotong = false;
  const potong: { mulai: number; selesai: number }[] = [];
  for (const e of episode) {
    if (e.jenis !== JENIS_DIHITUNG) continue;
    if (!e.selesai) berjalan = true;
    const s0 = e.mulai.getTime();
    const s1 = (e.selesai ?? akhirBatas).getTime();
    const a = Math.max(s0, batas.masuk.getTime());
    const b = Math.min(s1, akhirBatas.getTime());
    if (a !== s0 || (e.selesai && b !== s1)) terpotong = true;
    if (b > a) potong.push({ mulai: a, selesai: b });
  }
  potong.sort((x, y) => x.mulai - y.mulai);
  const gabung: { mulai: number; selesai: number }[] = [];
  for (const r of potong) {
    const akhir = gabung.at(-1);
    if (akhir && r.mulai <= akhir.selesai) akhir.selesai = Math.max(akhir.selesai, r.selesai);
    else gabung.push({ ...r });
  }
  const rentang = gabung.map((r) => ({
    mulai: new Date(r.mulai),
    selesai: new Date(r.selesai),
    menit: Math.floor((r.selesai - r.mulai) / MENIT),
  }));
  const totalMenit = rentang.reduce((s, r) => s + r.menit, 0);
  return {
    rentang,
    totalMenit,
    jam: jamDariMenit(totalMenit),
    terpanjangJam: rentang.reduce((m, r) => Math.max(m, Math.floor(r.menit / 60)), 0),
    mulai: rentang[0]?.mulai ?? null,
    selesai: rentang.at(-1)?.selesai ?? null,
    berjalan,
    terpotong,
  };
}

/** "96.71" / "9671" / " 96.72 " → "9671" / "9672". */
export const normalKodeIcd9 = (kode: string) => kode.replace(/[.\s]/g, "").toUpperCase();

const KODE_VENT = new Set(["9670", "9671", "9672"]);

export interface CekKodeVentilasi {
  status: "tidak_berlaku" | "lolos" | "peringatan";
  keterangan: string;
}

/** Pra-cek kode prosedur ventilasi terhadap jam tercatat (tidak memblokir — keputusan koder). */
export function cekKodeVentilasi(r: RingkasVentilasi, kodeProsedur: readonly string[]): CekKodeVentilasi {
  const kode = new Set(kodeProsedur.map(normalKodeIcd9).filter((k) => KODE_VENT.has(k)));
  const ada = r.rentang.length > 0;
  if (!ada && kode.size === 0) return { status: "tidak_berlaku", keterangan: "Tidak ada ventilasi mekanik invasif tercatat" };
  if (!ada) {
    return {
      status: "peringatan",
      keterangan: "Kode ventilasi (96.7x) ada di koding, tetapi log ventilator kosong — jam ventilator dikirim 0",
    };
  }
  const butuh9672 = r.rentang.some((x) => x.menit >= AMBANG_9672_JAM * 60);
  const butuh9671 = r.rentang.some((x) => x.menit < AMBANG_9672_JAM * 60);
  if (kode.size === 0) {
    return {
      status: "peringatan",
      keterangan: `Ventilasi invasif ${r.jam} jam tercatat, kode ${butuh9672 ? "96.72" : "96.71"} belum ada di koding`,
    };
  }
  if (kode.has("9670")) {
    return { status: "peringatan", keterangan: `Kode 96.70 (durasi tak spesifik) — log mencatat ${r.jam} jam, pakai ${butuh9672 ? "96.72" : "96.71"}` };
  }
  if (kode.has("9672") && !butuh9672) {
    return {
      status: "peringatan",
      keterangan: `96.72 butuh ≥ ${AMBANG_9672_JAM} jam berturut-turut; episode terpanjang tercatat ${r.terpanjangJam} jam`,
    };
  }
  if (butuh9672 && !kode.has("9672")) {
    return { status: "peringatan", keterangan: `Ada episode ≥ ${AMBANG_9672_JAM} jam berturut-turut (${r.terpanjangJam} jam) — seharusnya 96.72` };
  }
  if (kode.has("9671") && !butuh9671) {
    return { status: "peringatan", keterangan: `96.71 untuk < ${AMBANG_9672_JAM} jam, padahal semua episode ≥ ${AMBANG_9672_JAM} jam` };
  }
  return { status: "lolos", keterangan: `Ventilasi invasif ${r.jam} jam sesuai kode ${[...kode].map((k) => `${k.slice(0, 2)}.${k.slice(2)}`).join(", ")}` };
}
