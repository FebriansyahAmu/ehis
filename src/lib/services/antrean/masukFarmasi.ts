import type { KeadaanResep } from "@/lib/antrean/aturan/farmasi";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import type { Tx } from "@/lib/db/prisma";
import type { MesinAntrean } from "./mesinAntrean";
import type { Pelaku } from "./pelaku";

export async function masukFarmasi(
  mesin: MesinAntrean,
  diPoli: AntreanEntity,
  resep: KeadaanResep,
  pelaku: Pelaku,
  tx: Tx,
): Promise<AntreanEntity> {
  const diFarmasi = await mesin.langkahWajib(diPoli, "keFarmasi", pelaku, tx);
  return resep === "disiapkan" ? mesin.langkahWajib(diFarmasi, "layaniFarmasi", pelaku, tx) : diFarmasi;
}
