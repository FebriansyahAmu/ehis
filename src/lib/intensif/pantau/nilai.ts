import type { KelompokUmur, Rentang } from "@/lib/vital/batas";
import { UDARA_RUANG } from "@/lib/vital/oksigen";
import { BAGIAN_CPOT, type IsiPantau, type JawabanCam, type NilaiCpot, type Pupil } from "./isi";
import { ANGKA_VENTILATOR, BATAS_VENTILATOR, galatVentilator, type AngkaVentilator } from "./ventilator";

export const ANGKA_PANTAU = ["cvp", "etco2", "fio2", "ukuranKanan", "ukuranKiri", ...ANGKA_VENTILATOR] as const;
export type AngkaPantau = (typeof ANGKA_PANTAU)[number];

const UKURAN_PUPIL: Rentang = [1, 9];

export const BATAS_PANTAU: Record<AngkaPantau, { nama: string; rentang: Rentang; satuKoma?: true }> = {
  cvp: { nama: "CVP", rentang: [-10, 50] },
  etco2: { nama: "EtCO₂", rentang: [0, 150] },
  fio2: { nama: "FiO₂", rentang: [UDARA_RUANG, 100] },
  ukuranKanan: { nama: "Pupil kanan", rentang: UKURAN_PUPIL },
  ukuranKiri: { nama: "Pupil kiri", rentang: UKURAN_PUPIL },
  ...BATAS_VENTILATOR,
};

const satuAngkaKoma = (nilai: number): boolean => Number(nilai.toFixed(1)) === nilai;

export function galatAngkaPantau(ukuran: AngkaPantau, nilai: number): string | null {
  const { nama, rentang: [bawah, atas], satuKoma } = BATAS_PANTAU[ukuran];
  if (satuKoma && !satuAngkaKoma(nilai)) return `${nama} paling banyak satu angka di belakang koma`;
  if (!satuKoma && !Number.isInteger(nilai)) return `${nama} harus bilangan bulat`;
  return nilai >= bawah && nilai <= atas ? null : `${nama} ${bawah} sampai ${atas}`;
}

export const skalaDewasa = (kelompok: KelompokUmur | null): boolean => kelompok === null || kelompok === "dewasa";

const CPOT_NYERI = 3;
export const totalCpot = (cpot: NilaiCpot): number => BAGIAN_CPOT.reduce((jumlah, bagian) => jumlah + cpot[bagian], 0);
export const cpotNyeri = (total: number): boolean => total >= CPOT_NYERI;

const RASS_TERENDAH_CAM = -3;
export const camBisaDinilai = (rass: number): boolean => rass >= RASS_TERENDAH_CAM;

export type HasilCam = "Positif" | "Negatif";

export function hasilCam(rass: number | null, cam: JawabanCam | null): HasilCam | null {
  if (!cam || rass === null || !camBisaDinilai(rass)) return null;
  if (!cam.berubah) return "Negatif";
  if (cam.perhatian === null) return null;
  if (!cam.perhatian) return "Negatif";
  if (rass !== 0) return "Positif";
  if (cam.pikiran === null) return null;
  return cam.pikiran ? "Positif" : "Negatif";
}

const BEDA_PUPIL_WAJAR = 1;

export function pupilJanggal(kanan: Pupil | null, kiri: Pupil | null): string | null {
  if ([kanan, kiri].some((p) => p?.reaksi === "Tidak_Ada")) return "Tidak bereaksi";
  const berbeda = kanan?.ukuran != null && kiri?.ukuran != null && Math.abs(kanan.ukuran - kiri.ukuran) > BEDA_PUPIL_WAJAR;
  return berbeda ? "Tidak sama besar" : null;
}

export type GalatPantau = Partial<Record<keyof IsiPantau | AngkaVentilator, string>>;

function galatPupil(pupil: Pupil | null): string | null {
  if (!pupil) return null;
  if (pupil.reaksi === "Tidak_Dinilai") return pupil.ukuran === null ? null : "Kosongkan ukurannya bila tidak bisa dinilai";
  return pupil.ukuran === null ? "Isi ukuran pupilnya" : null;
}

function galatCam({ rass, cam, tidakDinilai }: IsiPantau): string | null {
  if (!cam) return null;
  if (tidakDinilai.cam) return "Isi jawabannya atau alasannya, jangan keduanya";
  if (rass === null) return "Isi RASS dulu";
  if (!camBisaDinilai(rass)) return "Tidak bisa dinilai pada RASS −4 dan −5";
  return hasilCam(rass, cam) === null ? "Lengkapi langkah CAM-ICU" : null;
}

export function galatPantau(isi: IsiPantau): GalatPantau {
  const galat = {
    rass: isi.rass !== null && isi.tidakDinilai.rass ? "Isi nilainya atau alasannya, jangan keduanya" : null,
    fio2: isi.fio2Perkiraan && isi.fio2 === null ? "Isi FiO₂" : null,
    pupilKanan: galatPupil(isi.pupilKanan),
    pupilKiri: galatPupil(isi.pupilKiri),
    cam: galatCam(isi),
  } satisfies Partial<Record<keyof IsiPantau, string | null>>;
  return {
    ...(Object.fromEntries(Object.entries(galat).filter(([, pesan]) => pesan !== null)) as GalatPantau),
    ...(isi.ventilator && galatVentilator(isi.ventilator)),
  };
}

const SKALA_DEWASA = ["rass", "cpot", "cam"] as const;

export function galatUmur(isi: IsiPantau, kelompok: KelompokUmur | null): GalatPantau {
  if (skalaDewasa(kelompok)) return {};
  const terisi = SKALA_DEWASA.filter((skala) => isi[skala] !== null);
  return Object.fromEntries(terisi.map((skala) => [skala, "Skala ini untuk umur 18 tahun ke atas"]));
}

export const pantauTerisi = ({ irama, cvp, etco2, fio2, pupilKanan, pupilKiri, rass, cpot, cam, ventilator, tidakDinilai }: IsiPantau): boolean =>
  [irama, cvp, etco2, fio2, pupilKanan, pupilKiri, rass, cpot, cam, ventilator].some((nilai) => nilai !== null) || Object.keys(tidakDinilai).length > 0;
