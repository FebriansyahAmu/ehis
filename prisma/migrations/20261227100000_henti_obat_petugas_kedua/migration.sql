ALTER TABLE "medicalrecord"."resep_item"
  ADD COLUMN "dihentikan_at" TIMESTAMPTZ(3),
  ADD COLUMN "dihentikan_oleh" TEXT,
  ADD COLUMN "dihentikan_user_id" UUID,
  ADD COLUMN "dihentikan_pegawai_id" UUID,
  ADD COLUMN "alasan_henti" TEXT,
  ADD COLUMN "catatan_henti" TEXT,
  ADD COLUMN "henti_sebelum_serah" BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT "resep_item_henti_chk" CHECK (
    ("dihentikan_at" IS NULL) = ("dihentikan_oleh" IS NULL)
    AND ("dihentikan_at" IS NULL) = ("alasan_henti" IS NULL)
    AND ("dihentikan_at" IS NOT NULL OR NOT "henti_sebelum_serah")
  );

ALTER TABLE "medicalrecord"."mar_entry"
  ADD COLUMN "sumber_obat" TEXT,
  ADD COLUMN "perawat2_pegawai_id" UUID;

ALTER TABLE "medicalrecord"."resep_dispensing"
  ADD COLUMN "petugas2_nar_pegawai_id" UUID;

UPDATE "medicalrecord"."resep_item" AS item
SET "kategori" = split_part(obat."golongan", '_', 1)
FROM "master"."obat" AS obat, "medicalrecord"."resep_order" AS resep
WHERE obat."kode" = item."kode_obat"
  AND resep."id" = item."resep_order_id"
  AND resep."status" NOT IN ('Selesai', 'Dibatalkan')
  AND split_part(obat."golongan", '_', 1) IN ('Narkotika', 'Psikotropika');
