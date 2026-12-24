DROP INDEX "antrean"."antrean_pasien_aktif_key";

CREATE UNIQUE INDEX "antrean_pasien_loket_key" ON "antrean"."antrean"("pasien_id", "tanggal")
    WHERE "status" IN ('MenungguAdmisi', 'DipanggilAdmisi', 'DilayaniAdmisi');
CREATE UNIQUE INDEX "antrean_pasien_booking_key" ON "antrean"."antrean"("pasien_id", "tanggal", "poli_id")
    WHERE "status" = 'Booked';

ALTER TABLE "antrean"."antrean" ADD COLUMN "farmasi_lewat_at" TIMESTAMPTZ(3);

CREATE TABLE "antrean"."pos_depo" (
    "pos_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,

    CONSTRAINT "pos_depo_pkey" PRIMARY KEY ("pos_id", "location_id")
);
CREATE INDEX "pos_depo_location_id_idx" ON "antrean"."pos_depo"("location_id");
ALTER TABLE "antrean"."pos_depo" ADD CONSTRAINT "pos_depo_pos_id_fkey"
    FOREIGN KEY ("pos_id") REFERENCES "antrean"."pos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "antrean"."pos_depo" ADD CONSTRAINT "pos_depo_location_id_fkey"
    FOREIGN KEY ("location_id") REFERENCES "master"."location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "antrean"."percobaan" (
    "kunci" TEXT NOT NULL,
    "mulai" TIMESTAMPTZ(3) NOT NULL,
    "jumlah" INTEGER NOT NULL,

    CONSTRAINT "percobaan_pkey" PRIMARY KEY ("kunci")
);
CREATE INDEX "percobaan_mulai_idx" ON "antrean"."percobaan"("mulai");
