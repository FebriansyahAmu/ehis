// Aturan murni tab Terapi — dipakai server (validasi transisi) & UI (status + sorotan). Tanpa I/O.
//
// Status pemberian diturunkan dari catatan (urut waktu): Mulai membuka, Lepas menutup, Reaksi
// (transfusi) juga menutup karena transfusi wajib dihentikan. Observasi/Ubah hanya saat berjalan.
// Sorotan (bukan pengganti penilaian klinis):
//  - Transfusi: observasi 15 menit pertama belum dicatat · kantong berjalan > 4 jam · reaksi tercatat.
//  - Oksigen: SpO2 terakhir di bawah target (≥ 3 poin = kritis) · di atas target bila batas atasnya
//             di bawah 98% (risiko hiperoksia/hiperkapnia, BTS 2017).
//  - Cairan: skor VIP ≥ 2 (pindahkan kanula) · lokasi belum dinilai > 1 shift · estimasi kolf habis.

import {
  CATATAN_PER_JENIS, JAM_PENILAIAN_VIP, MENIT_MAKS_KANTONG, MENIT_OBSERVASI_AWAL, MENIT_TTV_PRA, TARGET_SPO2_INFO,
  menitHabis,
  type AlatO2, type JenisCatatan, type JenisTerapi, type StatusTerapi,
} from "@/lib/terapi/katalogTerapi";
import { nilaiTargetSpo2 } from "@/lib/vital/oksigen";

export interface CatatanLike {
  jenis: JenisCatatan;
  waktu: string | Date;
  data: Record<string, unknown>;
}

export interface TerapiLike {
  jenis: JenisTerapi;
  status: StatusTerapi;
  instruksi: Record<string, unknown>;
  catatan: CatatanLike[];
}

const ms = (w: string | Date) => (w instanceof Date ? w : new Date(w)).getTime();
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** Catatan urut waktu naik (stabil untuk waktu sama). */
export const urut = <T extends Pick<CatatanLike, "waktu">>(c: readonly T[]): T[] => [...c].sort((a, b) => ms(a.waktu) - ms(b.waktu));

export const menutup = (jenis: JenisCatatan): boolean => jenis === "Lepas" || jenis === "Reaksi";

export interface Pemberian<T extends CatatanLike = CatatanLike> {
  berjalan: boolean;
  /** Catatan "Mulai" pemberian yang sedang berjalan / terakhir. */
  mulai: T | null;
  /** Catatan sejak "Mulai" terakhir (termasuk Mulai). */
  episode: T[];
  /** Waktu catatan pembuka/penutup terakhir — catatan transisi baru tidak boleh lebih awal. */
  transisiTerakhir: number | null;
  jumlahMulai: number;
}

export function pemberian<T extends CatatanLike>(catatan: readonly T[]): Pemberian<T> {
  const c = urut(catatan);
  let mulai: T | null = null;
  let idxMulai = -1;
  let berjalan = false;
  let transisi: number | null = null;
  let jumlahMulai = 0;
  for (const [i, x] of c.entries()) {
    if (x.jenis === "Mulai") { mulai = x; idxMulai = i; berjalan = true; transisi = ms(x.waktu); jumlahMulai += 1; }
    else if (menutup(x.jenis)) { berjalan = false; transisi = ms(x.waktu); }
  }
  return { berjalan, mulai, episode: idxMulai >= 0 ? c.slice(idxMulai) : [], transisiTerakhir: transisi, jumlahMulai };
}

export interface MasaPemberian {
  mulaiAt: Date;
  lepasAt: Date | null;
}

export function masaPemberian(catatan: readonly Pick<CatatanLike, "jenis" | "waktu">[]): MasaPemberian[] {
  const masa: MasaPemberian[] = [];
  for (const { jenis, waktu } of urut(catatan)) {
    const berjalan = masa.at(-1);
    if (jenis === "Mulai") masa.push({ mulaiAt: new Date(waktu), lepasAt: null });
    else if (menutup(jenis) && berjalan?.lepasAt === null) berjalan.lepasAt = new Date(waktu);
  }
  return masa;
}

/** Galat transisi catatan baru (null = sah). Server memanggilnya sebelum menyimpan. */
export function galatTransisi(t: TerapiLike, jenis: JenisCatatan, waktu: Date): string | null {
  if (t.status !== "Aktif") return "Terapi sudah diakhiri — buat instruksi baru bila perlu";
  if (!CATATAN_PER_JENIS[t.jenis].includes(jenis)) return "Jenis catatan tidak berlaku untuk terapi ini";
  const p = pemberian(t.catatan);
  if (p.transisiTerakhir !== null && waktu.getTime() < p.transisiTerakhir) {
    return "Jam catatan lebih awal dari catatan mulai/lepas terakhir — periksa jamnya";
  }
  if (jenis === "Mulai") {
    if (p.berjalan) return "Pemberian masih berjalan — catat lepas/selesai dulu";
    if (t.jenis === "Transfusi") {
      const total = num(t.instruksi.jumlahKantong) ?? 0;
      if (p.jumlahMulai >= total) return `Semua ${total} kantong sesuai instruksi sudah diberikan`;
    }
    return null;
  }
  if (!p.berjalan) return "Belum ada pemberian yang berjalan — catat mulai dulu";
  return null;
}

/** Nomor kantong berikutnya (transfusi). */
export const kantongBerikut = (t: TerapiLike) => pemberian(t.catatan).jumlahMulai + 1;

// ── Kondisi terkini ───────────────────────────────────────────────────────────
export interface KondisiCairan { mlPerJam: number | null; kolfKe: number | null; vip: number | null; vipAt: number | null; kolfMulaiAt: number | null }
export interface KondisiO2 { alat: AlatO2 | null; flow: number | null; fio2: number | null; spo2: number | null; spo2At: number | null }

export function kondisiCairan(t: TerapiLike): KondisiCairan {
  const p = pemberian(t.catatan);
  let mlPerJam = num(t.instruksi.mlPerJam);
  let kolfKe: number | null = null;
  let kolfMulaiAt: number | null = null;
  let vip: number | null = null;
  let vipAt: number | null = null;
  for (const c of p.episode) {
    mlPerJam = num(c.data.mlPerJam) ?? mlPerJam;
    if (c.jenis === "Mulai" || (c.jenis === "Ubah" && c.data.aksi === "Ganti_Kolf")) {
      kolfKe = num(c.data.kolfKe) ?? kolfKe;
      kolfMulaiAt = ms(c.waktu);
    }
    if (num(c.data.skorVip) !== null) { vip = num(c.data.skorVip); vipAt = ms(c.waktu); }
  }
  return { mlPerJam, kolfKe, vip, vipAt, kolfMulaiAt };
}

export function kondisiO2(t: TerapiLike): KondisiO2 {
  const p = pemberian(t.catatan);
  const out: KondisiO2 = {
    alat: (str(t.instruksi.alat) as AlatO2 | null), flow: num(t.instruksi.flow), fio2: num(t.instruksi.fio2), spo2: null, spo2At: null,
  };
  for (const c of p.berjalan ? p.episode : []) {
    if (str(c.data.alat)) { out.alat = c.data.alat as AlatO2; out.flow = num(c.data.flow); out.fio2 = num(c.data.fio2); }
    if (num(c.data.spo2) !== null) { out.spo2 = num(c.data.spo2); out.spo2At = ms(c.waktu); }
  }
  return out;
}

export function targetSpo2(instruksi: Record<string, unknown>): { min: number; maks: number } | null {
  const t = str(instruksi.target);
  if (t === "94-98" || t === "88-92") return { min: TARGET_SPO2_INFO[t].min, maks: TARGET_SPO2_INFO[t].max };
  const min = num(instruksi.targetMin);
  const maks = num(instruksi.targetMax);
  return min !== null && maks !== null ? { min, maks } : null;
}

// ── Sorotan ───────────────────────────────────────────────────────────────────
export type Tingkat = "kritis" | "waspada";
export interface Sorotan { tingkat: Tingkat; pesan: string }

const menitSejak = (t: number, kini: Date) => Math.floor((kini.getTime() - t) / 60_000);

export function sorotan(t: TerapiLike, kini: Date): Sorotan[] {
  if (t.status !== "Aktif") return [];
  const out: Sorotan[] = [];
  const p = pemberian(t.catatan);

  if (t.jenis === "Transfusi") {
    if (t.catatan.some((c) => c.jenis === "Reaksi")) out.push({ tingkat: "kritis", pesan: "Reaksi transfusi tercatat — tinjau dokter sebelum kantong berikutnya" });
    if (p.berjalan && p.mulai) {
      const lama = menitSejak(ms(p.mulai.waktu), kini);
      const ada15 = p.episode.some((c) => c.jenis === "Observasi" && c.data.fase === "15_Menit");
      if (!ada15 && lama >= MENIT_OBSERVASI_AWAL) {
        out.push({ tingkat: lama >= MENIT_OBSERVASI_AWAL * 2 ? "kritis" : "waspada", pesan: "Observasi 15 menit pertama belum dicatat" });
      }
      if (lama >= MENIT_MAKS_KANTONG) out.push({ tingkat: "kritis", pesan: "Kantong berjalan lebih dari 4 jam — hentikan & laporkan" });
      else if (lama >= MENIT_MAKS_KANTONG - 30) out.push({ tingkat: "waspada", pesan: "Kantong mendekati batas 4 jam" });
    }
  }

  if (t.jenis === "Oksigen" && p.berjalan) {
    const k = kondisiO2(t);
    const tg = targetSpo2(t.instruksi);
    const luar = tg && k.spo2 !== null ? nilaiTargetSpo2(k.spo2, tg) : null;
    if (tg && luar) {
      const saran = luar.arah === "bawah" ? "nilai ulang dan titrasi" : "pertimbangkan turunkan oksigen";
      out.push({ tingkat: luar.tingkat, pesan: `SpO2 ${k.spo2}% di ${luar.arah} target ${tg.min} sampai ${tg.maks}%, ${saran}` });
    }
  }

  if (t.jenis === "Cairan" && p.berjalan) {
    const k = kondisiCairan(t);
    if (k.vip !== null && k.vip >= 2) out.push({ tingkat: "kritis", pesan: `Skor VIP ${k.vip} — pindahkan kanula` });
    const acuanVip = k.vipAt ?? (p.mulai ? ms(p.mulai.waktu) : null);
    if (acuanVip !== null && menitSejak(acuanVip, kini) >= JAM_PENILAIAN_VIP * 60) {
      out.push({ tingkat: "waspada", pesan: "Lokasi infus belum dinilai (skor VIP) di shift ini" });
    }
    const vol = num(t.instruksi.volumeMl);
    const habis = vol !== null && k.mlPerJam !== null ? menitHabis(vol, k.mlPerJam) : null;
    if (habis !== null && k.kolfMulaiAt !== null) {
      const sisa = habis - menitSejak(k.kolfMulaiAt, kini);
      if (sisa <= 0) out.push({ tingkat: "waspada", pesan: "Estimasi kolf sudah habis — ganti kolf atau lepas infus" });
      else if (sisa <= 30) out.push({ tingkat: "waspada", pesan: `Estimasi kolf habis ± ${sisa} menit lagi` });
    }
  }
  return out;
}

/** TTV pra-transfusi harus ≤ 60 menit sebelum kantong dimulai — UI memakai ini untuk prefill dari TTV. */
export const ttvPraMasihBerlaku = (ttvAt: Date, mulai: Date) => {
  const selisih = (mulai.getTime() - ttvAt.getTime()) / 60_000;
  return selisih >= 0 && selisih <= MENIT_TTV_PRA;
};
