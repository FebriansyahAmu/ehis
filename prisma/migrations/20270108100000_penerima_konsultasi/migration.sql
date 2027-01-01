WITH pegawai AS (
  SELECT MIN(n."id"::text)::uuid AS "id", n."nama"
    FROM (
      SELECT p."id", CONCAT(NULLIF(p."gelar_depan", '') || ' ', p."nama_lengkap", ', ' || NULLIF(p."gelar_belakang", '')) AS "nama"
        FROM "master"."pegawai" p
    ) n
   GROUP BY n."nama"
  HAVING COUNT(*) = 1
)
UPDATE "medicalrecord"."konsultasi" k
   SET "diterima_pegawai_id" = pegawai."id"
  FROM pegawai
 WHERE k."status" = 'Diterima'
   AND k."diterima_pegawai_id" IS NULL
   AND k."diterima_oleh" = pegawai."nama";

UPDATE "medicalrecord"."konsultasi"
   SET "status" = 'Terkirim', "diterima_at" = NULL, "diterima_oleh" = NULL
 WHERE "status" = 'Diterima'
   AND "diterima_pegawai_id" IS NULL;
