import { z } from "zod";
import { ALASAN_PER_PENILAIAN, IRAMA, RASS_TERENDAH, RASS_TERTINGGI, REAKSI_PUPIL, type IsiPantau } from "@/lib/intensif/pantau/isi";
import { galatAngkaPantau, galatPantau, pantauTerisi, type AngkaPantau } from "@/lib/intensif/pantau/nilai";
import { MODE_VENTILATOR } from "@/lib/intensif/pantau/ventilator";
import { SHIFT, type Shift } from "@/lib/shift/jamShift";
import {
  ALASAN_TIDAK_DINILAI, LABEL_PARAMETER, PARAMETER_VITAL, STATUS_KESADARAN, alasanBerlaku, bernilai,
  type Pengukuran, type TandaVital,
} from "@/lib/vital/parameter";
import { BATAS_TERLEBAR, galatTandaVital, type KelompokUmur, type UkuranBerbatas } from "@/lib/vital/batas";
import type { VitalTerkini } from "@/lib/vital/terkini";

export const StatusKesadaran = z.enum(STATUS_KESADARAN);
export type StatusKesadaran = z.infer<typeof StatusKesadaran>;

export const RIShift = z.enum(SHIFT);
export type RIShift = Shift;

export const ObservasiParam = z.object({ id: z.uuid(), observasiId: z.uuid() });

const MAKS_ALASAN = 300;
export const BATAS_ALASAN_KOREKSI = MAKS_ALASAN;

const angka = (ukuran: UkuranBerbatas) => z.number().min(BATAS_TERLEBAR[ukuran][0]).max(BATAS_TERLEBAR[ukuran][1]);
const ukuran = (nama: UkuranBerbatas) => angka(nama).nullable();

const bulat = (bawah: number, atas: number) => z.number().int().min(bawah).max(atas);
const angkaPantau = (nama: AngkaPantau) =>
  z.number().refine((nilai) => galatAngkaPantau(nama, nilai) === null, { error: ({ input }) => galatAngkaPantau(nama, Number(input)) ?? undefined });
const skorCpot = bulat(0, 2);
const pupil = (nama: AngkaPantau) => z.object({ ukuran: angkaPantau(nama).nullable(), reaksi: z.enum(REAKSI_PUPIL) }).nullable();

const PantauInput = z.object({
  irama: z.enum(IRAMA).nullable(),
  cvp: angkaPantau("cvp").nullable(),
  etco2: angkaPantau("etco2").nullable(),
  fio2: angkaPantau("fio2").nullable(),
  fio2Perkiraan: z.boolean(),
  pupilKanan: pupil("ukuranKanan"),
  pupilKiri: pupil("ukuranKiri"),
  rass: bulat(RASS_TERENDAH, RASS_TERTINGGI).nullable(),
  cpot: z.object({ wajah: skorCpot, gerakan: skorCpot, otot: skorCpot, ventilasi: skorCpot }).nullable(),
  cam: z.object({ berubah: z.boolean(), perhatian: z.boolean().nullable(), pikiran: z.boolean().nullable() }).nullable(),
  ventilator: z.object({
    mode: z.enum(MODE_VENTILATOR),
    ventTidal: angkaPantau("ventTidal").nullable(),
    ventLaju: angkaPantau("ventLaju").nullable(),
    ventTekanan: angkaPantau("ventTekanan").nullable(),
    ventPeep: angkaPantau("ventPeep").nullable(),
    ventPuncak: angkaPantau("ventPuncak").nullable(),
    ventPlato: angkaPantau("ventPlato").nullable(),
    ventFrekuensi: angkaPantau("ventFrekuensi").nullable().default(null),
    ventAmplitudo: angkaPantau("ventAmplitudo").nullable().default(null),
    ventRerata: angkaPantau("ventRerata").nullable().default(null),
  }).nullable().default(null),
  tidakDinilai: z.object({
    rass: z.enum(ALASAN_PER_PENILAIAN.rass).optional(),
    cam: z.enum(ALASAN_PER_PENILAIAN.cam).optional(),
  }),
}) satisfies z.ZodType<IsiPantau, unknown>;

const Isi = z.object({
  tdSistolik: ukuran("tdSistolik"),
  tdDiastolik: ukuran("tdDiastolik"),
  mapArteri: angka("mapArteri").int().optional(),
  nadi: ukuran("nadi"),
  respirasi: ukuran("respirasi"),
  suhu: ukuran("suhu"),
  spo2: ukuran("spo2"),
  gcsEye: ukuran("gcsEye"),
  gcsVerbal: ukuran("gcsVerbal"),
  gcsMotor: ukuran("gcsMotor"),
  skalaNyeri: ukuran("skalaNyeri"),
  beratBadan: angka("beratBadan").optional(),
  tinggiBadan: angka("tinggiBadan").optional(),
  statusKesadaran: StatusKesadaran.nullable(),
  tidakDinilai: z.partialRecord(z.enum(PARAMETER_VITAL), z.enum(ALASAN_TIDAK_DINILAI)).default({}),
  waktuObservasi: z.string().trim().max(40).optional(),
  pantau: PantauInput.nullable().default(null),
});

export const keVital = ({
  tdSistolik, tdDiastolik, mapArteri, nadi, respirasi, suhu, spo2, gcsEye, gcsVerbal, gcsMotor, skalaNyeri, beratBadan, tinggiBadan,
}: TandaVital): TandaVital => ({
  tdSistolik, tdDiastolik, mapArteri, nadi, respirasi, suhu, spo2, gcsEye, gcsVerbal, gcsMotor, skalaNyeri, beratBadan, tinggiBadan,
});

export const ObservationInput = Isi.superRefine((isi, ctx) => {
  const { statusKesadaran, tidakDinilai, pantau } = isi;
  const memakaiCpot = tidakDinilai.skalaNyeri === "Dinilai_CPOT";
  const vitalSigns = keVital(isi);
  const tolak = (medan: string, message: string) => ctx.addIssue({ code: "custom", path: [medan], message });

  for (const parameter of PARAMETER_VITAL) {
    const alasan = tidakDinilai[parameter];
    const ada = bernilai(parameter, { vitalSigns, statusKesadaran });
    const palpasi = parameter === "td" && alasan === "Palpasi";
    if (!alasan && !ada) tolak(parameter, `Isi ${LABEL_PARAMETER[parameter].toLowerCase()} atau alasannya`);
    else if (alasan && !alasanBerlaku(parameter, alasan)) tolak(parameter, "Alasan ini tidak berlaku untuk ukuran ini");
    else if (palpasi && !ada) tolak("tdSistolik", "Isi sistolik hasil palpasi");
    else if (alasan && ada && !palpasi) tolak(parameter, "Isi nilainya atau alasannya, jangan keduanya");
  }
  if (isi.tdSistolik !== null && (isi.tdDiastolik === null) !== (tidakDinilai.td === "Palpasi")) {
    tolak("tdDiastolik", isi.tdDiastolik === null ? "Isi diastolik, atau pilih palpasi" : "Kosongkan diastolik bila diukur dengan palpasi");
  }
  const hanyaTerlewat = PARAMETER_VITAL.every((p) => tidakDinilai[p] === "Tidak_Diukur");
  const tambahan = isi.mapArteri || isi.beratBadan || isi.tinggiBadan || (pantau && pantauTerisi(pantau));
  if (hanyaTerlewat && !tambahan) tolak("td", "Isi paling sedikit satu hasil pengukuran");
  if (memakaiCpot !== !!pantau?.cpot) tolak("cpot", memakaiCpot ? "Isi keempat bagian CPOT" : "Nyeri dinilai dengan satu skala saja");
  if (isi.mapArteri !== undefined && !pantau) tolak("mapArteri", "MAP arteri dicatat di Lembar Pantau");
  for (const [medan, pesan] of Object.entries(pantau ? galatPantau(pantau) : {})) tolak(medan, pesan);
  for (const [medan, pesan] of Object.entries(galatTandaVital(vitalSigns, null))) tolak(medan, pesan);
});
export type ObservationInput = z.infer<typeof ObservationInput>;

export const KoreksiObservasiInput = z.object({
  alasan: z.string().trim().min(1, "Isi alasannya").max(MAKS_ALASAN),
  pengganti: ObservationInput.nullable(),
});
export type KoreksiObservasiInput = z.infer<typeof KoreksiObservasiInput>;

export const DaftarObservasiQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  cursor: z.uuid().optional(),
});
export type DaftarObservasiQuery = z.infer<typeof DaftarObservasiQuery>;

export interface ObservationDTO extends Pengukuran {
  id: string;
  kunjunganId: string;
  tanggal: string;
  jam: string;
  shift: RIShift | null;
  perawat: string;
  waktuObservasi: string;
  authorUserId: string | null;
  createdAt: string;
  mengoreksiId: string | null;
  pantau: IsiPantau | null;
  ditarik: { pada: string; oleh: string; alasan: string; diganti: boolean } | null;
}

export interface AcuanVital {
  kelompok: KelompokUmur | null;
  umurTahun: number | null;
}

export interface RingkasVitalDTO {
  acuan: AcuanVital;
  terkini: VitalTerkini | null;
  pertama: ObservationDTO | null;
  terakhir: ObservationDTO | null;
  jumlah: number;
}
