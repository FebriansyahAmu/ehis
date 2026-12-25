import { db, type Tx } from "@/lib/db/prisma";

export async function ambil(kunci: string, pemegang: string, detik: number, tx?: Tx): Promise<boolean> {
  const baris = await db(tx).$queryRaw<{ kunci: string }[]>`
    INSERT INTO "encounter"."kunci_proses" AS k ("kunci", "pemegang", "sampai")
    VALUES (${kunci}, ${pemegang}::uuid, now() + make_interval(secs => ${detik}::double precision))
    ON CONFLICT ("kunci") DO UPDATE SET "pemegang" = EXCLUDED."pemegang", "sampai" = EXCLUDED."sampai"
    WHERE k."sampai" < now()
    RETURNING k."kunci"`;
  return baris.length > 0;
}

export async function lepas(kunci: string, pemegang: string, tx?: Tx): Promise<void> {
  await db(tx).kunciProses.deleteMany({ where: { kunci, pemegang } });
}
