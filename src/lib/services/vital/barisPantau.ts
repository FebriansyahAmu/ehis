import type { Prisma } from "@/generated/prisma/client";
import type { penilaianSejak } from "@/lib/dal/observationDal";
import type { Irama, IsiPantau, Pupil, ReaksiPupil } from "@/lib/intensif/pantau/isi";
import type { PenilaianTercatat } from "@/lib/intensif/rencana/penilaianHarian";
import type { TidakDinilai } from "@/lib/vital/parameter";

type KolomPantau = Omit<Prisma.PantauIntensifUncheckedCreateInput, "observasiId">;
type BarisPantau = Prisma.PantauIntensifGetPayload<object>;

export const keKolomPantau = ({ irama, cvp, etco2, fio2, fio2Perkiraan, pupilKanan, pupilKiri, rass, cpot, cam, tidakDinilai }: IsiPantau): KolomPantau => ({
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
  tidakDinilai,
});

const pupil = (ukuran: number | null, reaksi: string | null): Pupil | null => (reaksi ? { ukuran, reaksi: reaksi as ReaksiPupil } : null);

function cpotDari({ cpotWajah: wajah, cpotGerakan: gerakan, cpotOtot: otot, cpotVentilasi: ventilasi }: BarisPantau): IsiPantau["cpot"] {
  return wajah === null || gerakan === null || otot === null || ventilasi === null ? null : { wajah, gerakan, otot, ventilasi };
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
  tidakDinilai: b.tidakDinilai as IsiPantau["tidakDinilai"],
});

export const kePenilaianTercatat = ({ waktuObservasi, skalaNyeri, tidakDinilai, pantau }: Awaited<ReturnType<typeof penilaianSejak>>[number]): PenilaianTercatat => ({
  waktu: waktuObservasi,
  skalaNyeri,
  tidakDinilai: tidakDinilai as TidakDinilai,
  pantau: pantau && keIsiPantau(pantau),
});
