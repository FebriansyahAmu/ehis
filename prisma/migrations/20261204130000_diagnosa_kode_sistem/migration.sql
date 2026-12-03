-- Katalog asal kode diagnosa/prosedur rekam medis: pencarian tab Diagnosa kini menampilkan kode WHO
-- dan IM Kemenkes berdampingan. NULL = WHO (baris lama) · 'IM' = dipilih dari ICD-10 IM / ICD-9-CM IM.
-- Aditif & idempoten (kolom nullable, tanpa backfill).

ALTER TABLE "medicalrecord"."diagnosa"
  ADD COLUMN IF NOT EXISTS "kode_sistem" TEXT;

ALTER TABLE "medicalrecord"."diagnosa_prosedur"
  ADD COLUMN IF NOT EXISTS "kode_sistem" TEXT;
