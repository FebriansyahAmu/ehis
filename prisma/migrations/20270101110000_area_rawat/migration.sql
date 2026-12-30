CREATE TYPE "encounter"."AreaRawat" AS ENUM ('IGD', 'RawatJalan', 'RawatInap', 'Intensif');

ALTER TABLE "encounter"."kunjungan" ADD COLUMN "area_rawat" "encounter"."AreaRawat";

UPDATE "encounter"."kunjungan" k
SET "area_rawat" = CASE
  WHEN k."unit" = 'RawatJalan' THEN 'RawatJalan'
  WHEN l."location_type"::text IN ('ICU', 'HCU', 'ICCU', 'NICU', 'PICU', 'Intensif_Lain') THEN 'Intensif'
  WHEN k."unit" = 'RawatInap' OR l."location_type"::text IN ('Rawat_Inap', 'Isolasi') THEN 'RawatInap'
  ELSE 'IGD'
END::"encounter"."AreaRawat"
FROM "encounter"."kunjungan" asal
LEFT JOIN "master"."location" l ON l."id" = asal."ruangan_id"
WHERE asal."id" = k."id";

ALTER TABLE "encounter"."kunjungan"
  ALTER COLUMN "area_rawat" SET NOT NULL,
  ADD CONSTRAINT "kunjungan_area_rawat_chk" CHECK (
    ("unit" = 'RawatJalan') = ("area_rawat" = 'RawatJalan')
    AND NOT ("unit" = 'RawatInap' AND "area_rawat" = 'IGD')
  );

CREATE INDEX "kunjungan_area_rawat_status_idx" ON "encounter"."kunjungan" ("area_rawat", "status");

ALTER TABLE "auth"."akses_rekam_medis"
  DROP CONSTRAINT "akses_rekam_medis_outcome_chk",
  ADD CONSTRAINT "akses_rekam_medis_outcome_chk" CHECK ("outcome" IN ('allowed', 'denied', 'luar_area'));

CREATE INDEX "akses_rekam_medis_luar_area_idx"
  ON "auth"."akses_rekam_medis" ("last_at" DESC)
  WHERE "outcome" = 'luar_area';
