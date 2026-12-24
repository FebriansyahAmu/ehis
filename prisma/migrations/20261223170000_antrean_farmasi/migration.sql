ALTER TABLE "antrean"."pos"
    ADD COLUMN "layanan" TEXT NOT NULL DEFAULT 'Admisi',
    ADD CONSTRAINT "pos_layanan_chk" CHECK ("layanan" IN ('Admisi', 'Farmasi'));

ALTER TABLE "antrean"."antrean"
    ADD COLUMN "farmasi_awalan" TEXT,
    ADD COLUMN "farmasi_angka" INTEGER,
    ADD COLUMN "farmasi_loket_id" UUID,
    ADD CONSTRAINT "antrean_farmasi_loket_id_fkey" FOREIGN KEY ("farmasi_loket_id")
        REFERENCES "antrean"."loket"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "antrean_nomor_farmasi_chk" CHECK (
        num_nulls("farmasi_awalan", "farmasi_angka", "farmasi_loket_id") = 3
        OR (
            num_nulls("farmasi_awalan", "farmasi_angka", "farmasi_loket_id") = 0
            AND "farmasi_awalan" ~ '^[A-Z]{1,2}$'
            AND "farmasi_angka" > 0
        )
    );

CREATE UNIQUE INDEX "antrean_tanggal_farmasi_awalan_farmasi_angka_key"
    ON "antrean"."antrean"("tanggal", "farmasi_awalan", "farmasi_angka");
