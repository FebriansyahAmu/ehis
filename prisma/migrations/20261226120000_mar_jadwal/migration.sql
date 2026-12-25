ALTER TABLE "medicalrecord"."mar_entry" ADD COLUMN "jadwal" TEXT;

WITH "slot" ("kali", "shift", "jam") AS (
  VALUES
    (1, 'Pagi', '08:00'),
    (2, 'Pagi', '08:00'), (2, 'Siang', '20:00'),
    (3, 'Pagi', '08:00'), (3, 'Siang', '16:00'), (3, 'Malam', '22:00'),
    (4, 'Pagi', '12:00'), (4, 'Siang', '18:00'), (4, 'Malam', '00:00'), (4, 'Malam', '06:00'),
    (5, 'Pagi', '10:00'), (5, 'Pagi', '14:00'), (5, 'Siang', '18:00'), (5, 'Malam', '22:00'), (5, 'Malam', '06:00'),
    (6, 'Pagi', '08:00'), (6, 'Pagi', '12:00'), (6, 'Siang', '16:00'), (6, 'Siang', '20:00'), (6, 'Malam', '00:00'), (6, 'Malam', '04:00')
), "catatan" AS (
  SELECT "id", "shift", "resep_item_id",
    COALESCE("waktu_pemberian", to_char("created_at" AT TIME ZONE 'Asia/Jakarta', 'HH24:MI')) AS "jam"
  FROM "medicalrecord"."mar_entry"
), "terdekat" AS (
  SELECT DISTINCT ON (c."id") c."id", COALESCE(s."jam", c."jam") AS "jadwal"
  FROM "catatan" c
  LEFT JOIN "medicalrecord"."resep_item" r
    ON r."id" = c."resep_item_id" AND r."signa" !~* 'k/p|prn|(bila|jika) perlu|titrasi|kontinu|drip'
  LEFT JOIN "slot" s
    ON s."shift" = c."shift" AND s."kali" = substring(r."signa" FROM '^\s*(\d{1,2})\s*(?:[×xX]|[dD]{2})')::int
  CROSS JOIN LATERAL (
    SELECT abs(
      split_part(c."jam", ':', 1)::int * 60 + split_part(c."jam", ':', 2)::int
      - split_part(s."jam", ':', 1)::int * 60 - split_part(s."jam", ':', 2)::int
    ) AS "menit"
  ) j
  ORDER BY c."id", LEAST(j."menit", 1440 - j."menit")
)
UPDATE "medicalrecord"."mar_entry" m
SET "jadwal" = t."jadwal"
FROM "terdekat" t
WHERE t."id" = m."id";

ALTER TABLE "medicalrecord"."mar_entry" ALTER COLUMN "jadwal" SET NOT NULL;

WITH "terakhir" AS (
  SELECT DISTINCT ON ("resep_item_id", "tanggal", "shift")
    concat_ws(':', "resep_item_id", "tanggal", "shift") AS "kunci", "jadwal"
  FROM "medicalrecord"."mar_entry"
  ORDER BY "resep_item_id", "tanggal", "shift", "created_at" DESC
)
UPDATE "fhir"."resource_map" p
SET "local_id" = p."local_id" || ':' || t."jadwal"
FROM "terakhir" t
WHERE p."resource_type" = 'MedicationAdministration' AND p."local_id" = t."kunci";
