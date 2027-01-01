import type { ObservationEntity } from "@/lib/dal/observationDal";
import { keVital, type ObservationDTO } from "@/lib/schemas/observation";
import { rsDayKey, rsJam } from "@/lib/time/rsTime";
import { STATUS_KESADARAN, type Pengukuran, type StatusKesadaran, type TidakDinilai } from "@/lib/vital/parameter";
import type { PengukuranBerwaktu } from "@/lib/vital/terkini";
import { keIsiPantau } from "./barisPantau";

type UkuranOpsional = "mapArteri" | "beratBadan" | "tinggiBadan";
type Nilai = Omit<Parameters<typeof keVital>[0], UkuranOpsional> & Partial<Pick<ObservationEntity, UkuranOpsional>>;
export type BarisPengukuran = Nilai & Pick<ObservationEntity, "statusKesadaran" | "tidakDinilai">;

const kesadaran = (teks: string | null): StatusKesadaran | null => STATUS_KESADARAN.find((s) => s === teks) ?? null;

export const kePengukuran = (o: BarisPengukuran): Pengukuran => ({
  vitalSigns: keVital({
    ...o, mapArteri: o.mapArteri ?? undefined, beratBadan: o.beratBadan ?? undefined, tinggiBadan: o.tinggiBadan ?? undefined,
  }),
  statusKesadaran: kesadaran(o.statusKesadaran),
  tidakDinilai: o.tidakDinilai as TidakDinilai,
});

export const berwaktu = (o: BarisPengukuran & { waktuObservasi: Date }): PengukuranBerwaktu => ({
  ...kePengukuran(o),
  waktuObservasi: o.waktuObservasi.toISOString(),
});

export const keObservasiDTO = (o: ObservationEntity): ObservationDTO => ({
  ...berwaktu(o),
  id: o.id,
  kunjunganId: o.kunjunganId,
  tanggal: rsDayKey(o.waktuObservasi),
  jam: rsJam(o.waktuObservasi),
  shift: (o.shift as ObservationDTO["shift"]) ?? null,
  perawat: o.perawat,
  authorUserId: o.authorUserId,
  createdAt: o.createdAt.toISOString(),
  mengoreksiId: o.mengoreksiId,
  pantau: o.pantau && keIsiPantau(o.pantau),
  ditarik: o.ditarikAt && {
    pada: o.ditarikAt.toISOString(),
    oleh: o.ditarikOleh ?? "",
    alasan: o.alasanTarik ?? "",
    diganti: o.pengganti !== null,
  },
});
