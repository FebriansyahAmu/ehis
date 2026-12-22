import { formatNomor } from "@/lib/antrean/loketAntrean";
import type * as antreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";

type Dal = Pick<typeof antreanDal, "findAktifPasien">;

export async function antreanAktifLain(
  dal: Dal,
  a: AntreanEntity,
  pasienId: string,
  tx: Tx,
): Promise<AntreanEntity | null> {
  const aktif = await dal.findAktifPasien(pasienId, a.tanggal, tx);
  return aktif?.id === a.id ? null : aktif;
}

export async function pastikanUntukPasien(dal: Dal, a: AntreanEntity, pasienId: string, tx: Tx): Promise<void> {
  if (a.pasien && a.pasien.id !== pasienId) throw Errors.conflict("Antrean ini milik pasien lain");
  const lain = await antreanAktifLain(dal, a, pasienId, tx);
  if (lain) throw Errors.conflict(`Pasien masih punya antrean ${formatNomor(lain.awalan, lain.angka)} hari ini`);
}
