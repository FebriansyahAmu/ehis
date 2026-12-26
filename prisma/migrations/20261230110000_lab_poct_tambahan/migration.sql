ALTER TABLE "master"."lab_test"
  ADD COLUMN "poct" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "batas_tambahan_jam" INTEGER,
  ADD CONSTRAINT "lab_test_batas_tambahan_chk" CHECK ("batas_tambahan_jam" IS NULL OR "batas_tambahan_jam" BETWEEN 0 AND 720);

UPDATE "master"."lab_test" SET "poct" = true
WHERE "deleted_at" IS NULL AND "kode" IN ('GDS', 'GDP', 'HBA1C', 'TROP', 'DDIMER', 'PLANO');

ALTER TABLE "medicalrecord"."lab_order"
  ADD COLUMN "jenis" TEXT NOT NULL DEFAULT 'Laboratorium',
  ADD COLUMN "tambahan_dari_id" UUID,
  ADD COLUMN "peminta_id" UUID,
  ADD COLUMN "peminta" TEXT,
  ADD COLUMN "cara_minta" TEXT,
  ADD COLUMN "alat" TEXT,
  ADD COLUMN "dibatalkan_at" TIMESTAMPTZ(3),
  ADD COLUMN "dibatalkan_oleh" TEXT,
  ADD COLUMN "alasan_batal" TEXT;

ALTER TABLE "medicalrecord"."lab_order"
  ADD CONSTRAINT "lab_order_tambahan_dari_id_fkey" FOREIGN KEY ("tambahan_dari_id") REFERENCES "medicalrecord"."lab_order"("id") ON DELETE NO ACTION ON UPDATE CASCADE,
  ADD CONSTRAINT "lab_order_jenis_chk" CHECK ("jenis" IN ('Laboratorium', 'Tambahan', 'POCT')),
  ADD CONSTRAINT "lab_order_tambahan_chk" CHECK (
    ("jenis" = 'Tambahan') = ("tambahan_dari_id" IS NOT NULL)
    AND ("jenis" <> 'Tambahan' OR ("peminta_id" IS NOT NULL AND "peminta" IS NOT NULL AND "cara_minta" IS NOT NULL))
  ),
  ADD CONSTRAINT "lab_order_poct_chk" CHECK ("jenis" <> 'POCT' OR btrim(COALESCE("alat", '')) <> '');

CREATE INDEX "lab_order_tambahan_dari_id_idx" ON "medicalrecord"."lab_order"("tambahan_dari_id");
