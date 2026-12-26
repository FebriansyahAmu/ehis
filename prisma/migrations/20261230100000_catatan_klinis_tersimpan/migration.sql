CREATE TABLE "medicalrecord"."iwl_manual" (
  "id" UUID NOT NULL,
  "kunjungan_id" UUID NOT NULL,
  "tanggal" TEXT NOT NULL,
  "volume" INTEGER,
  "pencatat" TEXT NOT NULL,
  "author_user_id" UUID,
  "author_pegawai_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "iwl_manual_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "iwl_manual_kunjungan_id_fkey" FOREIGN KEY ("kunjungan_id") REFERENCES "encounter"."kunjungan"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "iwl_manual_tanggal_chk" CHECK ("tanggal" ~ '^\d{4}-\d{2}-\d{2}$'),
  CONSTRAINT "iwl_manual_volume_chk" CHECK ("volume" IS NULL OR "volume" BETWEEN 0 AND 10000)
);

CREATE INDEX "iwl_manual_kunjungan_id_tanggal_created_at_idx" ON "medicalrecord"."iwl_manual"("kunjungan_id", "tanggal", "created_at");

ALTER TABLE "medicalrecord"."terapi" ADD COLUMN "dokter_instruksi_id" UUID;
ALTER TABLE "medicalrecord"."asuhan_implementasi" ADD COLUMN "pemberi_instruksi_id" UUID;
ALTER TABLE "medicalrecord"."disposisi"
  ADD COLUMN "dokter_pegawai_id" UUID,
  ADD COLUMN "kematian" JSONB;
