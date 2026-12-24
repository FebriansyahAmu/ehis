ALTER TABLE "antrean"."antrean"
    DROP CONSTRAINT "antrean_nomor_farmasi_chk",
    DROP CONSTRAINT "antrean_farmasi_loket_id_fkey";

DROP INDEX "antrean"."antrean_tanggal_farmasi_awalan_farmasi_angka_key";

UPDATE "antrean"."antrean" SET "farmasi_angka" = NULL WHERE "farmasi_angka" IS NOT NULL;

ALTER TABLE "antrean"."antrean"
    DROP COLUMN "farmasi_awalan",
    DROP COLUMN "farmasi_loket_id",
    ADD CONSTRAINT "antrean_farmasi_angka_chk" CHECK ("farmasi_angka" > 0);

CREATE UNIQUE INDEX "antrean_tanggal_farmasi_angka_key" ON "antrean"."antrean"("tanggal", "farmasi_angka");

ALTER TABLE "antrean"."loket" ALTER COLUMN "huruf" DROP NOT NULL;

UPDATE "antrean"."loket" l
   SET "huruf" = NULL
  FROM "antrean"."pos" p
 WHERE p."id" = l."pos_id" AND p."layanan" = 'Farmasi';

UPDATE "antrean"."pos" SET "kelompok_pasien_baru" = '{}' WHERE "layanan" = 'Farmasi';
