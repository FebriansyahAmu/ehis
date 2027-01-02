import type { IwlManual, Pengukuran } from "@/lib/cairan/balans";
import type { AsalCairan } from "@/lib/cairan/terapiMasuk";
import type { EntryEntity, IwlEntity, TargetEntity } from "@/lib/dal/intakeOutput/intakeOutputDal";
import type { suhuDanBerat } from "@/lib/dal/observationDal";
import type { IOEntryDTO, IOKategori, IOTargetDTO, IOTipe } from "@/lib/schemas/intakeOutput/intakeOutput";
import { dinasSaat } from "@/lib/services/shift/shiftService";
import type { AturanShift } from "@/lib/shift/jamShift";
import { rsJam } from "@/lib/time/rsTime";

const asalEntri = ({ terapiId, marEntryId }: EntryEntity): AsalCairan | null => (terapiId ? "Terapi" : marEntryId ? "MAR" : null);

export const keEntriCairan = (aturan: AturanShift, kunjunganId: string) => (e: EntryEntity): IOEntryDTO => ({
  id: e.id,
  pada: e.waktu.toISOString(),
  waktu: rsJam(e.waktu),
  ...dinasSaat(aturan, e.waktu),
  tipe: e.tipe as IOTipe,
  kategori: e.kategori as IOKategori,
  subKategori: e.subKategori,
  volume: e.volume,
  catatan: e.catatan,
  pencatat: e.pencatat,
  lain: e.kunjunganId !== kunjunganId,
  asal: asalEntri(e),
  batal: e.deletedAt && { pada: e.deletedAt.toISOString(), oleh: e.deletedOleh, alasan: e.alasanHapus },
});

export const keTargetCairan = (t: TargetEntity): IOTargetDTO => ({
  restriksiIntake: t.restriksiIntake,
  targetBalance: t.targetBalance,
  catatan: t.catatan,
  updatedBy: t.updatedBy,
  updatedAt: t.createdAt.toISOString(),
});

export const keIwlManual = ({ tanggal, volume, pencatat }: IwlEntity): IwlManual => ({ tanggal, volume, pencatat });

type UkuranBadan = Awaited<ReturnType<typeof suhuDanBerat>>[number];

export const kePengukuran = (aturan: AturanShift) => ({ waktuObservasi, beratBadan, suhu }: UkuranBadan): Pengukuran => ({
  tanggal: dinasSaat(aturan, waktuObservasi).tanggal,
  beratBadan,
  suhu,
});
