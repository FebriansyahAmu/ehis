import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf, type RingkasanDraf } from "@/lib/draf/simpananDraf";
import {
  BAGIAN_CPOT, type Irama, type IsiPantau, type JawabanCam, type NilaiCpot, type PenilaianPantau, type AlasanPantau, type Pupil, type ReaksiPupil,
} from "@/lib/intensif/pantau/isi";
import { ANGKA_PANTAU, BATAS_PANTAU, camBisaDinilai, galatAngkaPantau, galatUmur, type AngkaPantau } from "@/lib/intensif/pantau/nilai";
import { ANGKA_VENTILATOR } from "@/lib/intensif/pantau/ventilator";
import type { ObservationDTO } from "@/lib/schemas/observation";
import type { KelompokUmur } from "@/lib/vital/batas";
import type { ParameterVital, TidakDinilai } from "@/lib/vital/parameter";
import {
  DRAF_VITAL, belumDiisi, isianDari, isianKosong, keAngka, keTeks, medanBerubah, periksaIsian, pilihAlasan, samaIsianVital, sisanyaTidakDiukur, type HasilPeriksa, type IsianVital,
} from "../ttv/isianVital";
import { isianVentilatorDari, setelanDari, tanpaMode, VENTILATOR_KOSONG, type IsianVentilator } from "./ventilator/isianVentilator";

export const SISI = ["Kanan", "Kiri"] as const;
export type Sisi = (typeof SISI)[number];
export type LangkahCam = "camBerubah" | "camPerhatian" | "camPikiran";

export interface IsianPantau extends IsianVital, IsianVentilator, Record<AngkaPantau, string>, Record<LangkahCam, boolean | null> {
  irama: Irama | null;
  fio2Perkiraan: boolean;
  reaksiKanan: ReaksiPupil | null;
  reaksiKiri: ReaksiPupil | null;
  rass: string;
  cpot: Partial<NilaiCpot>;
  alasanPantau: IsiPantau["tidakDinilai"];
}

export const DRAF_PANTAU = jenisDraf<IsianBerdasar<IsianPantau>>("lembar-pantau", "Pengukuran lembar pantau");

const PANTAU_KOSONG: Omit<IsianPantau, keyof IsianVital> = {
  cvp: "", etco2: "", fio2: "", ukuranKanan: "", ukuranKiri: "", irama: null, fio2Perkiraan: false, reaksiKanan: null, reaksiKiri: null,
  rass: "", cpot: {}, camBerubah: null, camPerhatian: null, camPikiran: null, alasanPantau: {},
  ...VENTILATOR_KOSONG,
};

export const isianPantauKosong = (): IsianPantau => ({ ...isianKosong(), ...PANTAU_KOSONG });

export function lanjutkanDrafVital({ subjek, tab, pemilik }: RingkasanDraf): void {
  const vital = DRAF_VITAL.baca(subjek);
  if (!vital || DRAF_PANTAU.baca(subjek)) return;
  const { dasar, isian } = vital.isi;
  DRAF_PANTAU.tulis(subjek, { tab, pemilik }, { dasar: { ...dasar, ...PANTAU_KOSONG }, isian: { ...isian, ...PANTAU_KOSONG } }, vital.pada);
  DRAF_VITAL.buang(subjek);
}

const BAGIAN_GCS: readonly ParameterVital[] = ["gcsEye", "gcsVerbal", "gcsMotor"];
const bagianGcs = (parameter: string): boolean => BAGIAN_GCS.some((bagian) => bagian === parameter);

function tanpaTandaKosong(alasan: TidakDinilai): TidakDinilai {
  const gcsDinilai = BAGIAN_GCS.some((bagian) => alasan[bagian] !== "Tidak_Diukur");
  return Object.fromEntries(Object.entries(alasan).filter(([parameter, isi]) => isi !== "Tidak_Diukur" || (gcsDinilai && bagianGcs(parameter))));
}

export function isianPantauDari(baris: ObservationDTO): IsianPantau {
  const { pantau } = baris;
  const vital = { ...isianDari(baris), tidakDinilai: tanpaTandaKosong(baris.tidakDinilai) };
  if (!pantau) return { ...vital, ...PANTAU_KOSONG };
  const { irama, cvp, etco2, fio2, fio2Perkiraan, pupilKanan, pupilKiri, rass, cpot, cam, ventilator, tidakDinilai } = pantau;
  return {
    ...vital,
    ...isianVentilatorDari(ventilator),
    irama,
    cvp: keTeks(cvp),
    etco2: keTeks(etco2),
    fio2: keTeks(fio2),
    fio2Perkiraan,
    ukuranKanan: keTeks(pupilKanan?.ukuran),
    reaksiKanan: pupilKanan?.reaksi ?? null,
    ukuranKiri: keTeks(pupilKiri?.ukuran),
    reaksiKiri: pupilKiri?.reaksi ?? null,
    rass: keTeks(rass),
    cpot: cpot ?? {},
    camBerubah: cam?.berubah ?? null,
    camPerhatian: cam?.perhatian ?? null,
    camPikiran: cam?.pikiran ?? null,
    alasanPantau: tidakDinilai,
  };
}

export const samaIsianPantau: (a: IsianPantau, b: IsianPantau) => boolean = samaIsianVital;

export const rassDari = ({ rass }: Pick<IsianPantau, "rass">): number | null => keAngka(rass);
export const memakaiCpot = ({ tidakDinilai }: IsianVital): boolean => tidakDinilai.skalaNyeri === "Dinilai_CPOT";

export const gantiSkalaNyeri = (isian: IsianPantau, cpot: boolean): Partial<IsianPantau> => ({
  ...pilihAlasan(isian, "skalaNyeri", cpot ? "Dinilai_CPOT" : null),
  cpot: {},
});

export function pilihAlasanPantau({ alasanPantau }: IsianPantau, penilaian: PenilaianPantau, alasan: AlasanPantau | null): Partial<IsianPantau> {
  const lainnya = Object.fromEntries(Object.entries(alasanPantau).filter(([p]) => p !== penilaian));
  return {
    alasanPantau: alasan ? { ...lainnya, [penilaian]: alasan } : lainnya,
    ...(alasan && penilaian === "rass" && { rass: "" }),
    ...(alasan && penilaian === "cam" && { camBerubah: null, camPerhatian: null, camPikiran: null }),
  };
}

export const samakanPupilKiri = ({ ukuranKanan, reaksiKanan }: IsianPantau): Partial<IsianPantau> => ({ ukuranKiri: ukuranKanan, reaksiKiri: reaksiKanan });

export function galatAngka(isian: IsianPantau, ukuran: AngkaPantau): string | null {
  const nilai = keAngka(isian[ukuran]);
  if (nilai === null) return null;
  return Number.isNaN(nilai) ? `${BATAS_PANTAU[ukuran].nama} diisi dengan angka` : galatAngkaPantau(ukuran, nilai);
}

const angkaSah = (isian: IsianPantau, ukuran: AngkaPantau): number | null => (galatAngka(isian, ukuran) ? null : keAngka(isian[ukuran]));

function pupilDari(isian: IsianPantau, sisi: Sisi): Pupil | null {
  const reaksi = isian[`reaksi${sisi}`];
  return reaksi && { reaksi, ukuran: angkaSah(isian, `ukuran${sisi}`) };
}

export function camDari(isian: IsianPantau): JawabanCam | null {
  const { camBerubah: berubah, camPerhatian, camPikiran } = isian;
  const rass = rassDari(isian);
  if (berubah === null || rass === null || !camBisaDinilai(rass)) return null;
  const perhatian = berubah ? camPerhatian : null;
  return { berubah, perhatian, pikiran: perhatian && rass === 0 ? camPikiran : null };
}

const cpotLengkap = (cpot: Partial<NilaiCpot>): cpot is NilaiCpot => BAGIAN_CPOT.every((bagian) => cpot[bagian] !== undefined);

export const pantauDari = (isian: IsianPantau): IsiPantau => ({
  irama: isian.irama,
  cvp: angkaSah(isian, "cvp"),
  etco2: angkaSah(isian, "etco2"),
  fio2: angkaSah(isian, "fio2"),
  fio2Perkiraan: isian.fio2Perkiraan,
  pupilKanan: pupilDari(isian, "Kanan"),
  pupilKiri: pupilDari(isian, "Kiri"),
  rass: rassDari(isian),
  cpot: memakaiCpot(isian) && cpotLengkap(isian.cpot) ? isian.cpot : null,
  cam: camDari(isian),
  ventilator: setelanDari(isian, (ukuran) => angkaSah(isian, ukuran)),
  tidakDinilai: isian.alasanPantau,
});

const tanpaReaksi = (isian: IsianPantau): object =>
  Object.fromEntries(SISI.filter((sisi) => isian[`ukuran${sisi}`].trim() && !isian[`reaksi${sisi}`]).map((sisi) => [`pupil${sisi}`, "Pilih reaksi pupilnya"]));

function dilewati(isian: IsianPantau): ParameterVital[] {
  const kosong = belumDiisi(isian);
  const gcsDinilai = BAGIAN_GCS.some((bagian) => !kosong.includes(bagian));
  return gcsDinilai ? kosong.filter((parameter) => !bagianGcs(parameter)) : kosong;
}

export function periksaPantau(isian: IsianPantau, kelompok: KelompokUmur | null): HasilPeriksa {
  const pantau = pantauDari(isian);
  const hasil = periksaIsian({ ...isian, ...sisanyaTidakDiukur(isian, dilewati(isian)) }, kelompok, pantau);
  const angka = ANGKA_PANTAU.flatMap((ukuran) => {
    const pesan = galatAngka(isian, ukuran);
    return pesan ? [[ukuran, pesan]] : [];
  });
  const galat = { ...hasil.galat, ...galatUmur(pantau, kelompok), ...tanpaReaksi(isian), ...tanpaMode(isian), ...Object.fromEntries(angka) };
  return Object.keys(galat).length === 0 ? hasil : { galat, isi: null };
}

const MEDAN_VENTILATOR = ["ventMode", ...ANGKA_VENTILATOR] as const;

const TERKAIT: Partial<Record<keyof IsianPantau, readonly string[]>> = {
  ukuranKanan: ["pupilKanan"], reaksiKanan: ["pupilKanan"], ukuranKiri: ["pupilKiri"], reaksiKiri: ["pupilKiri"],
  rass: ["cam"], alasanPantau: ["rass", "cam"], camBerubah: ["cam"], camPerhatian: ["cam"], camPikiran: ["cam"], tidakDinilai: ["cpot"], waktu: ["ventMode"],
  ...Object.fromEntries(MEDAN_VENTILATOR.map((medan) => [medan, MEDAN_VENTILATOR])),
};

export const medanPantauBerubah = (perubahan: Partial<IsianPantau>): object => ({
  ...medanBerubah(perubahan),
  ...Object.fromEntries((Object.keys(perubahan) as (keyof IsianPantau)[]).flatMap((medan) => TERKAIT[medan] ?? []).map((medan) => [medan, true])),
});
