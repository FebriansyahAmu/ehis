ALTER TABLE "medicalrecord"."penggantian_obat"
  DROP CONSTRAINT "penggantian_obat_lewat_chk",
  ADD CONSTRAINT "penggantian_obat_lewat_chk" CHECK ("lewat" IN ('Depo', 'Resep', 'Alihan', 'Ditarik', 'KePasien', 'Dialihkan'));

CREATE OR REPLACE VIEW "medicalrecord"."resep_item_troli" AS
SELECT
  item."id" AS "resep_item_id",
  COALESCE(pakai."jumlah", 0)::INTEGER AS "dipakai",
  COALESCE(ganti."jumlah", 0)::INTEGER AS "diganti"
FROM "medicalrecord"."resep_item" AS item
LEFT JOIN LATERAL (
  SELECT SUM(dosis."jumlah") AS "jumlah"
  FROM (
    SELECT DISTINCT ON (entri."tanggal", entri."shift", entri."jadwal") entri."sumber_obat", entri."jumlah"
    FROM "medicalrecord"."mar_entry" AS entri
    WHERE entri."resep_item_id" = item."id"
    ORDER BY entri."tanggal", entri."shift", entri."jadwal", entri."created_at" DESC, entri."id" DESC
  ) AS dosis
  WHERE dosis."sumber_obat" IN ('TroliEmergensi', 'StokRuangan')
) AS pakai ON TRUE
LEFT JOIN LATERAL (
  SELECT SUM(CASE WHEN penggantian."lewat" IN ('Depo', 'Resep', 'Alihan') THEN penggantian."jumlah" ELSE -penggantian."jumlah" END) AS "jumlah"
  FROM "medicalrecord"."penggantian_obat" AS penggantian
  WHERE penggantian."resep_item_id" = item."id"
) AS ganti ON TRUE;
