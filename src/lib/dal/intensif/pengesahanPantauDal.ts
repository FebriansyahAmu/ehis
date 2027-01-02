import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";
import type { MasaIntensif } from "@/lib/intensif/masuk";

export function listPengesahan(kunjunganIds: readonly string[], tx?: Tx) {
  return db(tx).pengesahanPantau.findMany({ where: { kunjunganId: { in: [...kunjunganIds] } }, orderBy: { createdAt: "asc" } });
}

export function cari(id: string, kunjunganId: string) {
  return db().pengesahanPantau.findFirst({ where: { id, kunjunganId } });
}

export function buat(data: Prisma.PengesahanPantauUncheckedCreateInput) {
  return db().pengesahanPantau.create({ data });
}

export async function dpjpnya(dokterId: string, pegawaiId: string): Promise<boolean> {
  return (await db().dokter.count({ where: { id: dokterId, pegawaiId } })) > 0;
}

export interface HariBerubah {
  tanggal: string;
  perubahanAt: Date;
}

export function perubahanHarian(
  kunjunganIds: readonly string[], masa: readonly MasaIntensif[], { zona, pagi }: { zona: string; pagi: string },
): Promise<HariBerubah[]> {
  if (masa.length === 0) return Promise.resolve([]);
  const mulai = masa.map(({ masukAt }) => masukAt.toISOString());
  const akhir = masa.map(({ keluarAt }) => keluarAt?.toISOString() ?? "infinity");
  return db().$queryRaw<HariBerubah[]>`
    SELECT to_char((b."waktu" AT TIME ZONE ${zona}) - ${pagi}::interval, 'YYYY-MM-DD') AS "tanggal",
           date_trunc('milliseconds', MAX(GREATEST(b."created_at", b."batal_at"))) AS "perubahanAt"
      FROM (
        SELECT o."waktu_observasi" AS "waktu", o."created_at", o."ditarik_at" AS "batal_at"
          FROM "medicalrecord"."observation" o
         WHERE o."kunjungan_id" = ANY(${[...kunjunganIds]}::uuid[])
        UNION ALL
        SELECT i."waktu", i."created_at", i."deleted_at"
          FROM "medicalrecord"."intake_output" i
         WHERE i."kunjungan_id" = ANY(${[...kunjunganIds]}::uuid[])
        UNION ALL
        SELECT c."waktu_catatan", GREATEST(c."created_at", (SELECT MAX(r."diubah_pada") FROM "medicalrecord"."cppt_riwayat" r WHERE r."cppt_id" = c."id")), c."deleted_at"
          FROM "medicalrecord"."cppt" c
         WHERE c."kunjungan_id" = ANY(${[...kunjunganIds]}::uuid[]) AND c."profesi" = 'Dokter'
      ) b
      JOIN unnest(${mulai}::text[], ${akhir}::text[]) AS m("mulai", "akhir")
        ON b."waktu" >= m."mulai"::timestamptz AND b."waktu" < m."akhir"::timestamptz
     GROUP BY 1
     ORDER BY 1`;
}
