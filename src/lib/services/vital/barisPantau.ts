import type { Prisma } from "@/generated/prisma/client";
import type { penilaianSejak } from "@/lib/dal/observationDal";
import type { Irama, IsiPantau, Pupil, ReaksiPupil } from "@/lib/intensif/pantau/isi";
import type { EpisodeVentilator, ModeVentilator, SetelanVentilator } from "@/lib/intensif/pantau/ventilator";
import type { PenilaianTercatat } from "@/lib/intensif/rencana/penilaianHarian";
import type { TidakDinilai } from "@/lib/vital/parameter";

type KolomPantau = Omit<Prisma.PantauIntensifUncheckedCreateInput, "observasiId">;
type BarisPantau = Prisma.PantauIntensifGetPayload<object>;

function keKolomVentilator(setelan: SetelanVentilator | null): Partial<KolomPantau> {
  if (!setelan) return {};
  const { mode: ventMode, ...angka } = setelan;
  return { ventMode, ...angka };
}

export const keKolomPantau = ({ irama, cvp, etco2, fio2, fio2Perkiraan, pupilKanan, pupilKiri, rass, cpot, cam, ventilator, tidakDinilai }: IsiPantau): KolomPantau => ({
  irama, cvp, etco2, fio2, fio2Perkiraan, rass,
  pupilKanan: pupilKanan?.ukuran,
  reaksiKanan: pupilKanan?.reaksi,
  pupilKiri: pupilKiri?.ukuran,
  reaksiKiri: pupilKiri?.reaksi,
  cpotWajah: cpot?.wajah,
  cpotGerakan: cpot?.gerakan,
  cpotOtot: cpot?.otot,
  cpotVentilasi: cpot?.ventilasi,
  camBerubah: cam?.berubah,
  camPerhatian: cam?.perhatian,
  camPikiran: cam?.pikiran,
  ...keKolomVentilator(ventilator),
  tidakDinilai,
});

const pupil = (ukuran: number | null, reaksi: string | null): Pupil | null => (reaksi ? { ukuran, reaksi: reaksi as ReaksiPupil } : null);

function cpotDari({ cpotWajah: wajah, cpotGerakan: gerakan, cpotOtot: otot, cpotVentilasi: ventilasi }: BarisPantau): IsiPantau["cpot"] {
  return wajah === null || gerakan === null || otot === null || ventilasi === null ? null : { wajah, gerakan, otot, ventilasi };
}

export const keEpisode = ({ mulaiAt, selesaiAt }: { mulaiAt: Date; selesaiAt: Date | null }): EpisodeVentilator => ({
  mulaiAt: mulaiAt.toISOString(),
  selesaiAt: selesaiAt && selesaiAt.toISOString(),
});

const desimal = (nilai: Prisma.Decimal | null): number | null => nilai && nilai.toNumber();

export function ventilatorDari({
  ventMode, ventTidal, ventLaju, ventTekanan, ventPeep, ventPuncak, ventPlato, ventFrekuensi, ventAmplitudo, ventRerata,
}: BarisPantau): SetelanVentilator | null {
  return ventMode === null ? null : {
    mode: ventMode as ModeVentilator, ventTidal, ventLaju, ventTekanan, ventPeep, ventPuncak, ventPlato,
    ventFrekuensi: desimal(ventFrekuensi), ventAmplitudo, ventRerata: desimal(ventRerata),
  };
}

export const keIsiPantau = (b: BarisPantau): IsiPantau => ({
  irama: b.irama as Irama | null,
  cvp: b.cvp,
  etco2: b.etco2,
  fio2: b.fio2,
  fio2Perkiraan: b.fio2Perkiraan,
  pupilKanan: pupil(b.pupilKanan, b.reaksiKanan),
  pupilKiri: pupil(b.pupilKiri, b.reaksiKiri),
  rass: b.rass,
  cpot: cpotDari(b),
  cam: b.camBerubah === null ? null : { berubah: b.camBerubah, perhatian: b.camPerhatian, pikiran: b.camPikiran },
  ventilator: ventilatorDari(b),
  tidakDinilai: b.tidakDinilai as IsiPantau["tidakDinilai"],
});

export const kePenilaianTercatat = ({ waktuObservasi, skalaNyeri, tidakDinilai, pantau }: Awaited<ReturnType<typeof penilaianSejak>>[number]): PenilaianTercatat => ({
  waktu: waktuObservasi,
  skalaNyeri,
  tidakDinilai: tidakDinilai as TidakDinilai,
  pantau: pantau && keIsiPantau(pantau),
});
