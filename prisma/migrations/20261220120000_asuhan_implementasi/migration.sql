-- Rekam Medis — Implementasi Asuhan Keperawatan (tahap ke-4 proses keperawatan; SIKI OTEK).
-- Satu baris = satu tindakan yang dilaksanakan / ditunda / tidak dilakukan pada satu waktu, anak
-- dari medicalrecord.asuhan_keperawatan. Satu sesi pencatatan = beberapa baris ber-`sesi_id` sama.
-- Append-only: tanpa edit; salah catat = hapus lunak beralasan. Gate clinical.keperawatan.

-- CreateTable
CREATE TABLE "medicalrecord"."asuhan_implementasi" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "asuhan_id" UUID NOT NULL,
    "sesi_id" UUID NOT NULL,
    "kategori" TEXT NOT NULL,
    "tindakan" TEXT NOT NULL,
    "dari_rencana" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL,
    "respon" TEXT,
    "alasan" TEXT,
    "alasan_catatan" TEXT,
    "sifat" TEXT NOT NULL DEFAULT 'Mandiri',
    "pemberi_instruksi" TEXT,
    "waktu" TIMESTAMPTZ(3) NOT NULL,
    "shift" TEXT NOT NULL,
    "perawat" TEXT NOT NULL,
    "author_user_id" UUID,
    "author_pegawai_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),
    "deleted_oleh" TEXT,
    "alasan_hapus" TEXT,

    CONSTRAINT "asuhan_implementasi_pkey" PRIMARY KEY ("id"),
    -- Invarian isian (cermin aturanImplementasi.ts): dilakukan → respon; tidak/ditunda → alasan.
    CONSTRAINT "asuhan_implementasi_respon_chk" CHECK ("status" <> 'Dilakukan' OR "respon" IS NOT NULL),
    CONSTRAINT "asuhan_implementasi_alasan_chk" CHECK ("status" = 'Dilakukan' OR "alasan" IS NOT NULL),
    CONSTRAINT "asuhan_implementasi_hapus_chk" CHECK ("deleted_at" IS NULL OR "alasan_hapus" IS NOT NULL)
);

-- CreateIndex
CREATE INDEX "asuhan_implementasi_kunjungan_id_deleted_at_waktu_idx" ON "medicalrecord"."asuhan_implementasi"("kunjungan_id", "deleted_at", "waktu");
CREATE INDEX "asuhan_implementasi_asuhan_id_waktu_idx" ON "medicalrecord"."asuhan_implementasi"("asuhan_id", "waktu");

-- AddForeignKey
ALTER TABLE "medicalrecord"."asuhan_implementasi"
    ADD CONSTRAINT "asuhan_implementasi_kunjungan_id_fkey"
    FOREIGN KEY ("kunjungan_id") REFERENCES "encounter"."kunjungan"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "medicalrecord"."asuhan_implementasi"
    ADD CONSTRAINT "asuhan_implementasi_asuhan_id_fkey"
    FOREIGN KEY ("asuhan_id") REFERENCES "medicalrecord"."asuhan_keperawatan"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
