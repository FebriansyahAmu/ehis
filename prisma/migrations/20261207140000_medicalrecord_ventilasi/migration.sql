-- Rekam Medis — Ventilasi (log pemakaian ventilator, IGD/RI/ICU; EG-10).
-- Satu baris = satu episode: mulai (INSERT) → selesai (UPDATE-stamp sekali) → koreksi ber-versi
-- (alasan wajib) → hapus lunak (alasan wajib). Jam = instan nyata (timestamptz) dari jam dinding
-- RS di form. Paling banyak SATU episode berjalan per kunjungan (partial unique). FK →
-- encounter.kunjungan cascade. Gate clinical.keperawatan (Admin/Dokter/Perawat).

-- CreateTable
CREATE TABLE "medicalrecord"."ventilasi" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "jalan_napas" TEXT NOT NULL,
    "mulai_at" TIMESTAMPTZ(3) NOT NULL,
    "selesai_at" TIMESTAMPTZ(3),
    "cara_selesai" TEXT,
    "catatan" TEXT,
    "mulai_oleh" TEXT NOT NULL,
    "mulai_by_user_id" UUID,
    "mulai_by_pegawai_id" UUID,
    "selesai_oleh" TEXT,
    "selesai_by_user_id" UUID,
    "selesai_by_pegawai_id" UUID,
    "koreksi_oleh" TEXT,
    "koreksi_alasan" TEXT,
    "koreksi_at" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "deleted_oleh" TEXT,
    "alasan_hapus" TEXT,

    CONSTRAINT "ventilasi_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ventilasi_selesai_chk" CHECK ("selesai_at" IS NULL OR "selesai_at" > "mulai_at")
);

-- CreateIndex
CREATE INDEX "ventilasi_kunjungan_id_deleted_at_idx" ON "medicalrecord"."ventilasi"("kunjungan_id", "deleted_at");

-- Satu episode berjalan per kunjungan (di luar Prisma schema — partial index).
CREATE UNIQUE INDEX "ventilasi_berjalan_uniq" ON "medicalrecord"."ventilasi"("kunjungan_id")
    WHERE "selesai_at" IS NULL AND "deleted_at" IS NULL;

-- AddForeignKey
ALTER TABLE "medicalrecord"."ventilasi"
    ADD CONSTRAINT "ventilasi_kunjungan_id_fkey"
    FOREIGN KEY ("kunjungan_id") REFERENCES "encounter"."kunjungan"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
