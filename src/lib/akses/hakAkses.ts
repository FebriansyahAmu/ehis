import { areaKelas, type AreaRawat, type UnitKunjungan } from "@/lib/kunjungan/areaRawat";

export const JAM_SUSULAN = 8;
export const JAM_DARURAT = 4;
const JAM_MS = 60 * 60 * 1000;
const DOKTER_UMUM = "Dokter";

export type JalurTulis = "area" | "dpjp" | "rawat_bersama" | "dokter_umum" | "susulan" | "darurat";
export type JalurBaca = "penerima" | "pernah_merawat" | "sedang_merawat";
export type Jalur = JalurTulis | JalurBaca;

export interface HakAkses {
  jalur: Jalur;
  tulis: boolean;
  sampai: Date | null;
}

export interface PetugasAkses {
  areaKerja: readonly string[];
  careUnits: readonly string[];
}

export interface KunjunganDiakses {
  unit: UnitKunjungan;
  areaRawat: AreaRawat;
}

export interface Perpindahan {
  dariKelas: string | null;
  keKelas: string | null;
  selesaiAt: Date | null;
}

export interface FaktaAkses {
  profesi: string | null;
  dpjp: boolean;
  rawatBersama: boolean;
  memberiInstruksi: boolean;
  pindah: readonly Perpindahan[];
  areaLanjutan: AreaRawat | null;
  areaKunjunganLain: readonly AreaRawat[];
  daruratSampai: Date | null;
}

export const batasDarurat = (mulai: Date): Date => new Date(mulai.getTime() + JAM_DARURAT * JAM_MS);

const menulis = (jalur: JalurTulis, sampai: Date | null = null): HakAkses => ({ jalur, tulis: true, sampai });
const membaca = (jalur: JalurBaca): HakAkses => ({ jalur, tulis: false, sampai: null });

function batasSusulan(ditinggalkan: readonly Date[]): Date | null {
  if (ditinggalkan.length === 0) return null;
  return new Date(Math.max(...ditinggalkan.map((d) => d.getTime())) + JAM_SUSULAN * JAM_MS);
}

export function hakAkses(petugas: PetugasAkses, { unit, areaRawat }: KunjunganDiakses, fakta: FaktaAkses, kini: Date): HakAkses | null {
  const bertugasDi = (area: AreaRawat): boolean => petugas.areaKerja.includes(area);
  const { profesi, pindah, areaLanjutan, daruratSampai } = fakta;

  if (bertugasDi(areaRawat)) return menulis("area");
  if (fakta.dpjp) return menulis("dpjp");
  if (fakta.rawatBersama) return menulis("rawat_bersama");
  if (areaRawat === "Intensif" && profesi === DOKTER_UMUM && bertugasDi("RawatInap")) return menulis("dokter_umum");

  const ditinggalkan = pindah.flatMap(({ dariKelas, selesaiAt }) => (selesaiAt && bertugasDi(areaKelas(unit, dariKelas)) ? [selesaiAt] : []));
  const susulan = batasSusulan(ditinggalkan);
  if (susulan && susulan > kini) return menulis("susulan", susulan);
  if (daruratSampai && daruratSampai > kini) return menulis("darurat", daruratSampai);

  if (fakta.memberiInstruksi) return membaca("pernah_merawat");
  const akanDirawatDi = pindah.flatMap(({ keKelas, selesaiAt }) => (selesaiAt ? [] : [areaKelas(unit, keKelas)]));
  if (akanDirawatDi.some(bertugasDi) || (areaLanjutan && bertugasDi(areaLanjutan))) return membaca("penerima");
  const pernahDirawatDi = pindah.flatMap(({ dariKelas, keKelas, selesaiAt }) => (selesaiAt ? [areaKelas(unit, dariKelas), areaKelas(unit, keKelas)] : []));
  if (pernahDirawatDi.some(bertugasDi)) return membaca("pernah_merawat");
  if (petugas.careUnits.includes(unit) && fakta.areaKunjunganLain.some(bertugasDi)) return membaca("sedang_merawat");
  return null;
}

export type AksiAkses = "baca" | "tulis";

export interface Akses {
  bebas: boolean;
  dalamUnit: boolean;
  menegakkan: boolean;
  dirawat: boolean;
  hak: HakAkses | null;
}

export type HasilAkses = "allowed" | "luar_area" | "susulan" | "darurat";

const berhak = ({ bebas, hak }: Akses, aksi: AksiAkses, jalurTambahan: readonly Jalur[]): boolean =>
  bebas || (hak !== null && (aksi === "baca" || hak.tulis || jalurTambahan.includes(hak.jalur)));

export const bolehAkses = (akses: Akses, aksi: AksiAkses, jalurTambahan: readonly Jalur[] = []): boolean =>
  berhak(akses, aksi, jalurTambahan) || (akses.dalamUnit && !akses.menegakkan);

export function hasilAkses(akses: Akses, aksi: AksiAkses, jalurTambahan: readonly Jalur[] = []): HasilAkses {
  if (!berhak(akses, aksi, jalurTambahan)) return "luar_area";
  if (akses.hak?.jalur === "darurat") return "darurat";
  return aksi === "tulis" && akses.hak?.jalur === "susulan" ? "susulan" : "allowed";
}

export type KeadaanAkses = "penuh" | "susulan" | "darurat" | "dicatat" | "baca";

export function keadaanAkses(akses: Akses): KeadaanAkses {
  const { jalur } = akses.hak ?? {};
  if (jalur === "susulan" || jalur === "darurat") return jalur;
  if (berhak(akses, "tulis", [])) return "penuh";
  return bolehAkses(akses, "tulis") ? "dicatat" : "baca";
}
