import { randomUUID } from "node:crypto";
import pg from "pg";
import { LAB_INTENSIF_SEED } from "../../src/lib/master/labIntensifSeed.ts";

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  await db.query("BEGIN");
  for (const { parameters, ...tes } of LAB_INTENSIF_SEED) {
    const id = randomUUID();
    const { rowCount } = await db.query(
      `INSERT INTO master.lab_test
         (id, kode, nama, kategori, spesimen, spesimen_snomed, metode, waktu_tunggu, poct, keterangan, loinc_code, loinc_display, active, updated_at)
       SELECT $1::uuid, $2::text, $3::text, $4, $5, $6, $7, $8, $9, $10, $11, $12, false, now()
       WHERE NOT EXISTS (SELECT 1 FROM master.lab_test WHERE deleted_at IS NULL AND (kode = $2 OR lower(nama) = lower($3)))`,
      [
        id, tes.kode, tes.nama, tes.kategori, tes.spesimen, tes.spesimenSnomed, tes.metode, tes.waktuTunggu,
        tes.poct ?? false, tes.keterangan, tes.loincCode, tes.loincDisplay,
      ],
    );
    if (!rowCount) {
      console.log(`lewati  ${tes.nama}: sudah ada di katalog`);
      continue;
    }
    for (const [urutan, p] of parameters.entries()) {
      await db.query(
        `INSERT INTO master.lab_parameter
           (id, test_id, nama, satuan, tipe_hasil, rujukan, critical_low, critical_high, urutan, loinc_code, loinc_display)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11)`,
        [
          randomUUID(), id, p.nama, p.satuan, p.tipeHasil, JSON.stringify(p.rujukan), p.criticalLow ?? null, p.criticalHigh ?? null,
          urutan, p.loincCode ?? null, p.loincDisplay ?? null,
        ],
      );
    }
    console.log(`diisi   ${tes.nama}: ${parameters.length} parameter, belum aktif`);
  }
  await db.query("COMMIT");
} catch (galat) {
  await db.query("ROLLBACK");
  throw galat;
} finally {
  await db.end();
}
