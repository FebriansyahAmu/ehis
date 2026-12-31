ALTER TABLE "encounter"."mutasi"
  ADD COLUMN "alasan_malam" TEXT;

ALTER TABLE "medicalrecord"."rekonsiliasi_obat"
  ADD COLUMN "acuan_jenis" TEXT,
  ADD COLUMN "acuan_id" UUID,
  ADD CONSTRAINT "rekonsiliasi_obat_acuan_chk" CHECK (
    ("acuan_jenis" IS NULL) = ("acuan_id" IS NULL)
    AND ("acuan_jenis" IS NULL OR "acuan_jenis" IN ('Obat', 'Terapi', 'Ventilator'))
  );
