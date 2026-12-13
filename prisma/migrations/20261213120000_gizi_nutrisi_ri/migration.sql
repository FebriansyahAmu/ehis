-- Rekam Medis — Gizi & Nutrisi Rawat Inap (PAGT Kemenkes / PMK 78/2013; SATUSEHAT RI langkah 20
-- "Pengiriman Data Diet (NutritionOrder)"). Tiga tabel baru, additive:
--   gizi_instruksi = instruksi diet (≈ NutritionOrder intent=order); satu berlaku per kunjungan
--                    (berakhir_at NULL), instruksi baru menutup yang lama.
--   gizi_asuhan    = catatan asuhan gizi ADIME dietisien (append-only, isi rinci JSONB).
--   gizi_asupan    = porsi makan dihabiskan per waktu makan (Comstock), latest-wins per slot.
-- FK → encounter.kunjungan cascade. Gate clinical.rekammedis + ABAC careUnit (route()).

-- CreateTable
CREATE TABLE "medicalrecord"."gizi_instruksi" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "waktu_mulai" TIMESTAMPTZ(3) NOT NULL,
    "puasa" BOOLEAN NOT NULL DEFAULT false,
    "alasan_puasa" TEXT,
    "jenis_diet" TEXT[],
    "jenis_diet_lain" TEXT,
    "bentuk" TEXT,
    "rute" TEXT NOT NULL DEFAULT 'oral',
    "enteral" JSONB,
    "frekuensi_utama" INTEGER NOT NULL DEFAULT 3,
    "frekuensi_selingan" INTEGER NOT NULL DEFAULT 2,
    "target" JSONB NOT NULL DEFAULT '{}',
    "pantangan" TEXT,
    "instruksi" TEXT,
    "pemberi" TEXT NOT NULL,
    "pemberi_profesi" TEXT NOT NULL,
    "author_user_id" UUID,
    "author_pegawai_id" UUID,
    "berakhir_at" TIMESTAMPTZ(3),
    "status_akhir" TEXT,
    "alasan_henti" TEXT,
    "dihentikan_oleh" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gizi_instruksi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medicalrecord"."gizi_asuhan" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "waktu" TIMESTAMPTZ(3) NOT NULL,
    "data" JSONB NOT NULL,
    "malnutrisi" BOOLEAN NOT NULL DEFAULT false,
    "keparahan" TEXT,
    "petugas" TEXT NOT NULL,
    "petugas_profesi" TEXT NOT NULL,
    "author_user_id" UUID,
    "author_pegawai_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gizi_asuhan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medicalrecord"."gizi_asupan" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "tanggal" TEXT NOT NULL,
    "waktu_makan" TEXT NOT NULL,
    "persen" INTEGER NOT NULL,
    "alasan" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "catatan" TEXT,
    "pencatat" TEXT NOT NULL,
    "author_user_id" UUID,
    "author_pegawai_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "gizi_asupan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "gizi_instruksi_kunjungan_id_created_at_idx" ON "medicalrecord"."gizi_instruksi"("kunjungan_id", "created_at");

-- Invarian: paling banyak satu instruksi berlaku per kunjungan (anti dua klik bersamaan).
CREATE UNIQUE INDEX "gizi_instruksi_satu_aktif" ON "medicalrecord"."gizi_instruksi"("kunjungan_id") WHERE "berakhir_at" IS NULL;

-- CreateIndex
CREATE INDEX "gizi_asuhan_kunjungan_id_waktu_idx" ON "medicalrecord"."gizi_asuhan"("kunjungan_id", "waktu");

-- CreateIndex
CREATE INDEX "gizi_asupan_kunjungan_id_tanggal_waktu_makan_created_at_idx" ON "medicalrecord"."gizi_asupan"("kunjungan_id", "tanggal", "waktu_makan", "created_at");

-- AddForeignKey
ALTER TABLE "medicalrecord"."gizi_instruksi"
    ADD CONSTRAINT "gizi_instruksi_kunjungan_id_fkey"
    FOREIGN KEY ("kunjungan_id") REFERENCES "encounter"."kunjungan"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicalrecord"."gizi_asuhan"
    ADD CONSTRAINT "gizi_asuhan_kunjungan_id_fkey"
    FOREIGN KEY ("kunjungan_id") REFERENCES "encounter"."kunjungan"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicalrecord"."gizi_asupan"
    ADD CONSTRAINT "gizi_asupan_kunjungan_id_fkey"
    FOREIGN KEY ("kunjungan_id") REFERENCES "encounter"."kunjungan"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
