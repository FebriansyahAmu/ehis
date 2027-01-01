import { z } from "zod";
import { SHIFT, type Shift } from "@/lib/shift/jamShift";
import {
  ALASAN_PER_PARAMETER, ALASAN_TIDAK_DINILAI, LABEL_PARAMETER, PARAMETER_VITAL, STATUS_KESADARAN, bernilai,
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

const Isi = z.object({
  tdSistolik: ukuran("tdSistolik"),
  tdDiastolik: ukuran("tdDiastolik"),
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
});

export const keVital = ({
  tdSistolik, tdDiastolik, nadi, respirasi, suhu, spo2, gcsEye, gcsVerbal, gcsMotor, skalaNyeri, beratBadan, tinggiBadan,
}: TandaVital): TandaVital => ({
  tdSistolik, tdDiastolik, nadi, respirasi, suhu, spo2, gcsEye, gcsVerbal, gcsMotor, skalaNyeri, beratBadan, tinggiBadan,
});

export const ObservationInput = Isi.superRefine((isi, ctx) => {
  const { statusKesadaran, tidakDinilai } = isi;
  const vitalSigns = keVital(isi);
  const tolak = (medan: string, message: string) => ctx.addIssue({ code: "custom", path: [medan], message });

  for (const parameter of PARAMETER_VITAL) {
    const alasan = tidakDinilai[parameter];
    const ada = bernilai(parameter, { vitalSigns, statusKesadaran });
    const palpasi = parameter === "td" && alasan === "Palpasi";
    if (!alasan && !ada) tolak(parameter, `Isi ${LABEL_PARAMETER[parameter].toLowerCase()} atau alasannya`);
    else if (alasan && !ALASAN_PER_PARAMETER[parameter].includes(alasan)) tolak(parameter, "Alasan ini tidak berlaku untuk ukuran ini");
    else if (palpasi && !ada) tolak("tdSistolik", "Isi sistolik hasil palpasi");
    else if (alasan && ada && !palpasi) tolak(parameter, "Isi nilainya atau alasannya, jangan keduanya");
  }
  if (isi.tdSistolik !== null && (isi.tdDiastolik === null) !== (tidakDinilai.td === "Palpasi")) {
    tolak("tdDiastolik", isi.tdDiastolik === null ? "Isi diastolik, atau pilih palpasi" : "Kosongkan diastolik bila diukur dengan palpasi");
  }
  const hanyaTerlewat = PARAMETER_VITAL.every((p) => tidakDinilai[p] === "Tidak_Diukur");
  if (hanyaTerlewat && !isi.beratBadan && !isi.tinggiBadan) tolak("td", "Isi paling sedikit satu hasil pengukuran");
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
