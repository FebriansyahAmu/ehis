import { tambahHari } from "@/lib/sep/pulangSep";
import { SHIFT, dinasPada, rentangDinas, type AturanShift, type Dinas, type Shift } from "@/lib/shift/jamShift";

const SEHARI = 1440;
const SUHU_NORMAL = 37;
const IWL_PER_KG = 10;
const KENAIKAN_PER_DERAJAT = 0.1;
const SEIMBANG = 200;
const BERAT = 1000;

export type ArahCairan = "intake" | "output";

export interface EntriCairan {
  tanggal: string;
  shift: Shift;
  tipe: ArahCairan;
  volume: number;
  batal?: object | null;
}

const dihitung = (entri: readonly EntriCairan[]): EntriCairan[] => entri.filter(({ batal }) => !batal);

export interface IwlManual {
  tanggal: string;
  volume: number | null;
  pencatat: string;
}

export interface DasarIwl {
  beratBadan: number | null;
  suhu: number | null;
}

export interface Pengukuran extends DasarIwl {
  tanggal: string;
}

export interface IwlHari {
  dasar: DasarIwl;
  hitungan: number | null;
  manual: IwlManual | null;
  harian: number | null;
}

export interface Masa {
  mulai: string;
  akhir: string | null;
}

export interface Balans {
  masuk: number;
  keluar: number;
  iwl: number | null;
  selisih: number;
}

export interface BalansHari extends Balans {
  tanggal: string;
  tercatat: boolean;
  iwlHari: IwlHari;
  perShift: Record<Shift, Balans>;
}

export interface SumberBalans {
  entri: readonly EntriCairan[];
  pengukuran: readonly Pengukuran[];
  iwlManual: readonly IwlManual[];
  aturan: AturanShift;
  masa: Masa;
  kini: string;
}

const selisihMenit = (dari: string, sampai: string): number => (Date.parse(`${sampai}Z`) - Date.parse(`${dari}Z`)) / 60_000;
const terakhir = (a: string, b: string): string => (a > b ? a : b);
const terdahulu = (a: string, b: string): string => (a < b ? a : b);

export function dasarIwl(terbaruDulu: readonly Pengukuran[], tanggal: string): DasarIwl {
  const sampaiHariItu = terbaruDulu.filter((p) => p.tanggal <= tanggal);
  const berberat = (p: Pengukuran) => !!p.beratBadan;
  const penimbangan = sampaiHariItu.find(berberat) ?? terbaruDulu.findLast(berberat);
  return {
    beratBadan: penimbangan?.beratBadan ?? null,
    suhu: sampaiHariItu.find((p) => p.suhu)?.suhu ?? null,
  };
}

export function ringkasPerHari(terbaruDulu: readonly Pengukuran[]): Pengukuran[] {
  const hari = new Map<string, Pengukuran>();
  for (const { tanggal, beratBadan, suhu } of terbaruDulu) {
    const terbaru = hari.get(tanggal);
    hari.set(tanggal, { tanggal, beratBadan: terbaru?.beratBadan ?? beratBadan, suhu: terbaru?.suhu ?? suhu });
  }
  return [...hari.values()];
}

export function hitungIwl({ beratBadan, suhu }: DasarIwl): number | null {
  if (beratBadan === null) return null;
  const dasar = beratBadan * IWL_PER_KG;
  return Math.round(dasar + Math.max(0, (suhu ?? SUHU_NORMAL) - SUHU_NORMAL) * KENAIKAN_PER_DERAJAT * dasar);
}

export function iwlPada(tanggal: string, pengukuran: readonly Pengukuran[], iwlManual: readonly IwlManual[]): IwlHari {
  const dasar = dasarIwl(pengukuran, tanggal);
  const hitungan = hitungIwl(dasar);
  const tercatat = iwlManual.find((m) => m.tanggal === tanggal) ?? null;
  const manual = tercatat?.volume == null ? null : tercatat;
  return { dasar, hitungan, manual, harian: manual?.volume ?? hitungan };
}

function iwlDinas(harian: number | null, dinas: Dinas, { aturan, masa, kini }: SumberBalans): number | null {
  if (harian === null) return null;
  const { mulai, akhir } = rentangDinas(aturan, dinas);
  const lama = selisihMenit(terakhir(mulai, masa.mulai), terdahulu(akhir, terdahulu(masa.akhir ?? kini, kini)));
  return Math.round((harian * Math.max(0, lama)) / SEHARI);
}

const jumlah = (entri: readonly EntriCairan[], tipe: ArahCairan): number =>
  entri.reduce((total, e) => (e.tipe === tipe ? total + e.volume : total), 0);

export function balansHari(sumber: SumberBalans, tanggal: string): BalansHari {
  const hariItu = dihitung(sumber.entri).filter((e) => e.tanggal === tanggal);
  const iwlHari = iwlPada(tanggal, sumber.pengukuran, sumber.iwlManual);
  const perShift = Object.fromEntries(SHIFT.map((shift) => {
    const entri = hariItu.filter((e) => e.shift === shift);
    const masuk = jumlah(entri, "intake");
    const keluar = jumlah(entri, "output");
    const iwl = iwlDinas(iwlHari.harian, { tanggal, shift }, sumber);
    return [shift, { masuk, keluar, iwl, selisih: masuk - keluar - (iwl ?? 0) }];
  })) as Record<Shift, Balans>;
  const total = (ambil: (b: Balans) => number) => SHIFT.reduce((n, shift) => n + ambil(perShift[shift]), 0);
  return {
    tanggal,
    tercatat: hariItu.length > 0,
    iwlHari,
    perShift,
    masuk: total((b) => b.masuk),
    keluar: total((b) => b.keluar),
    iwl: iwlHari.harian === null ? null : total((b) => b.iwl ?? 0),
    selisih: total((b) => b.selisih),
  };
}

export function riwayatBalans(sumber: SumberBalans): BalansHari[] {
  const { aturan, masa, kini } = sumber;
  const entri = dihitung(sumber.entri);
  if (entri.length === 0) return [];
  const dicatat = entri.map((e) => e.tanggal);
  const awal = dicatat.reduce(terdahulu, dinasPada(aturan, masa.mulai).tanggal);
  const riwayat: BalansHari[] = [];
  for (let t = dicatat.reduce(terakhir, dinasPada(aturan, terdahulu(masa.akhir ?? kini, kini)).tanggal); t >= awal; t = tambahHari(t, -1)) {
    riwayat.push(balansHari(sumber, t));
  }
  return riwayat;
}

export const hariDinasKe = (aturan: AturanShift, masa: Masa, tanggal: string): number =>
  selisihMenit(`${dinasPada(aturan, masa.mulai).tanggal}T00:00`, `${tanggal}T00:00`) / SEHARI + 1;

export type NadaBalans = "seimbang" | "lebih" | "kurang";

export function artiBalans(selisih: number): { label: string; nada: NadaBalans; berat: boolean } {
  const besar = Math.abs(selisih);
  if (besar <= SEIMBANG) return { label: "Seimbang", nada: "seimbang", berat: false };
  const berat = besar > BERAT;
  const nada = selisih > 0 ? "lebih" : "kurang";
  return { label: `${nada === "lebih" ? "Kelebihan" : "Kekurangan"}${berat ? " berat" : ""}`, nada, berat };
}
