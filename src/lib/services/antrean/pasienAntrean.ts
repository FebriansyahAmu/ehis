import { SEBELUM_POLI } from "@/lib/antrean/aturan/alur";
import { nomorBerlaku } from "@/lib/antrean/nomorAntrean";
import type * as antreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { STATUS_DI_FARMASI, STATUS_DI_POLI, type StatusAntrean } from "@/lib/schemas/antrean/nilai";

type Dal = Pick<typeof antreanDal, "listMilikPasien">;

export const listBelumDidaftarkan = (dal: Dal, pasienId: string, tanggal: Date, tx: Tx): Promise<AntreanEntity[]> =>
  dal.listMilikPasien(pasienId, tanggal, SEBELUM_POLI, tx);

const BELUM_SELESAI: readonly StatusAntrean[] = [...SEBELUM_POLI, ...STATUS_DI_POLI, ...STATUS_DI_FARMASI];

export interface AntreanPasien {
  berjalan: AntreanEntity | null;
  menungguObat: AntreanEntity[];
}

export async function antreanPasien(dal: Dal, pasienId: string, tanggal: Date, tx?: Tx): Promise<AntreanPasien> {
  const milik = await dal.listMilikPasien(pasienId, tanggal, BELUM_SELESAI, tx);
  const diFarmasi = (a: AntreanEntity) => STATUS_DI_FARMASI.includes(a.status as StatusAntrean);
  const dipegang = milik.filter((a) => !diFarmasi(a));
  return {
    berjalan: dipegang.find((a) => a.status !== "Booked") ?? dipegang[0] ?? null,
    menungguObat: milik.filter(diFarmasi),
  };
}

export async function pastikanUntukPasien(
  dal: Dal,
  a: AntreanEntity,
  { pasienId, poliId }: { pasienId: string; poliId: string | null },
  tx: Tx,
): Promise<void> {
  if (a.pasien && a.pasien.id !== pasienId) throw Errors.conflict("Antrean ini milik pasien lain");
  const lain = (await listBelumDidaftarkan(dal, pasienId, a.tanggal, tx)).find(
    (x) => x.id !== a.id && (x.status !== "Booked" || x.poliId === poliId),
  );
  if (lain) throw Errors.conflict(`Pasien masih punya antrean ${nomorBerlaku(lain)} di hari yang sama`);
}
