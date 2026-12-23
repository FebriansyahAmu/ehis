ALTER TABLE "antrean"."antrean"
    ADD COLUMN "poli_awalan" TEXT,
    ADD COLUMN "poli_angka" INTEGER;

UPDATE "antrean"."antrean" AS a
SET "poli_awalan" = a."awalan", "poli_angka" = a."angka"
FROM "antrean"."poli" AS p
WHERE p."id" = a."poli_id"
  AND p."kode" = a."awalan"
  AND EXISTS (SELECT 1 FROM "encounter"."kunjungan" AS k WHERE k."antrean_kodebooking" = a."kodebooking");

ALTER TABLE "antrean"."antrean"
    ADD CONSTRAINT "antrean_nomor_poli_chk" CHECK (
        ("poli_awalan" IS NULL AND "poli_angka" IS NULL)
        OR (
            num_nulls("poli_awalan", "poli_angka", "poli_id") = 0
            AND "poli_awalan" ~ '^[A-Z]{3}$'
            AND "poli_angka" > 0
        )
    );

CREATE UNIQUE INDEX "antrean_tanggal_poli_awalan_poli_angka_key"
    ON "antrean"."antrean"("tanggal", "poli_awalan", "poli_angka");
