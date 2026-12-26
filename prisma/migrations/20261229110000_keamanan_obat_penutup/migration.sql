ALTER TABLE "auth"."users"
  ADD COLUMN "pin_hash" TEXT,
  ADD COLUMN "pin_diatur_at" TIMESTAMPTZ(3),
  ADD COLUMN "pin_gagal" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "pin_terkunci_sampai" TIMESTAMPTZ(3),
  ADD CONSTRAINT "users_pin_chk" CHECK (("pin_hash" IS NULL) = ("pin_diatur_at" IS NULL) AND "pin_gagal" >= 0);

ALTER TABLE "master"."obat"
  ADD COLUMN "dosis_ginjal" TEXT;

ALTER TABLE "medicalrecord"."asesmen_alergi"
  ADD COLUMN "zat_aktif" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "medicalrecord"."resep_telaah"
  ADD COLUMN "fungsi_ginjal" JSONB;

ALTER TABLE "medicalrecord"."resep_dispensing"
  ADD COLUMN "penerima_bukti" UUID;

CREATE UNIQUE INDEX "resep_dispensing_penerima_bukti_key" ON "medicalrecord"."resep_dispensing" ("penerima_bukti");

ALTER TABLE "medicalrecord"."mar_entry"
  ADD COLUMN "tempat_id" UUID,
  ADD COLUMN "tempat_nama" TEXT,
  ADD CONSTRAINT "mar_entry_tempat_chk" CHECK (
    ("tempat_id" IS NULL) = ("tempat_nama" IS NULL)
    AND ("tempat_id" IS NULL OR "sumber_obat" IN ('TroliEmergensi', 'StokRuangan'))
  );

CREATE TABLE "medicalrecord"."mar_entry_batch" (
  "id" UUID NOT NULL,
  "mar_entry_id" UUID NOT NULL,
  "batch_id" UUID,
  "batch_no" TEXT NOT NULL,
  "kedaluwarsa" DATE,
  "jumlah" INTEGER NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mar_entry_batch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "mar_entry_batch_jumlah_chk" CHECK ("jumlah" > 0),
  CONSTRAINT "mar_entry_batch_mar_entry_id_fkey" FOREIGN KEY ("mar_entry_id")
    REFERENCES "medicalrecord"."mar_entry" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "mar_entry_batch_mar_entry_id_idx" ON "medicalrecord"."mar_entry_batch" ("mar_entry_id");
CREATE INDEX "mar_entry_batch_batch_no_idx" ON "medicalrecord"."mar_entry_batch" ("batch_no");

ALTER TABLE "medicalrecord"."penggantian_obat"
  ADD COLUMN "tempat_id" UUID,
  DROP CONSTRAINT "penggantian_obat_lewat_chk",
  ADD CONSTRAINT "penggantian_obat_lewat_chk" CHECK ("lewat" IN ('Depo', 'Resep', 'Alihan', 'Ditarik', 'Dialihkan'));

CREATE OR REPLACE VIEW "medicalrecord"."resep_item_troli" AS
SELECT
  item."id" AS "resep_item_id",
  COALESCE(pakai."jumlah", 0)::INTEGER AS "dipakai",
  COALESCE(ganti."jumlah", 0)::INTEGER AS "diganti"
FROM "medicalrecord"."resep_item" AS item
LEFT JOIN LATERAL (
  SELECT SUM(dosis."jumlah") AS "jumlah"
  FROM (
    SELECT DISTINCT ON (entri."tanggal", entri."shift", entri."jadwal") entri."sumber_obat", entri."jumlah"
    FROM "medicalrecord"."mar_entry" AS entri
    WHERE entri."resep_item_id" = item."id"
    ORDER BY entri."tanggal", entri."shift", entri."jadwal", entri."created_at" DESC, entri."id" DESC
  ) AS dosis
  WHERE dosis."sumber_obat" IN ('TroliEmergensi', 'StokRuangan')
) AS pakai ON TRUE
LEFT JOIN LATERAL (
  SELECT SUM(CASE WHEN penggantian."lewat" IN ('Ditarik', 'Dialihkan') THEN -penggantian."jumlah" ELSE penggantian."jumlah" END) AS "jumlah"
  FROM "medicalrecord"."penggantian_obat" AS penggantian
  WHERE penggantian."resep_item_id" = item."id"
) AS ganti ON TRUE;

ALTER TABLE "medicalrecord"."resep_item"
  ADD COLUMN "troli_terbuka" BOOLEAN NOT NULL DEFAULT false;

UPDATE "medicalrecord"."resep_item" AS item
SET "troli_terbuka" = true
FROM "medicalrecord"."resep_item_troli" AS troli
WHERE troli."resep_item_id" = item."id" AND troli."dipakai" <> troli."diganti";

CREATE INDEX "resep_item_troli_terbuka_idx" ON "medicalrecord"."resep_item" ("id") WHERE "troli_terbuka";

ALTER TABLE "billing"."invoice"
  ADD COLUMN "total_koreksi" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "invoice_total_koreksi_chk" CHECK (
    "total_koreksi" >= 0 AND ("total_koreksi" = 0 OR ("total_final" IS NOT NULL AND "total_koreksi" <= "total_final"))
  );

CREATE TABLE "billing"."nota_koreksi" (
  "id" UUID NOT NULL,
  "nomor" TEXT NOT NULL,
  "invoice_id" UUID NOT NULL,
  "kunjungan_id" UUID NOT NULL,
  "finalisasi_at" TIMESTAMPTZ(3) NOT NULL,
  "sumber" TEXT NOT NULL,
  "sumber_id" UUID NOT NULL,
  "alasan" TEXT NOT NULL,
  "total" INTEGER NOT NULL,
  "dibuat_oleh" TEXT NOT NULL,
  "author_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "nota_koreksi_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "nota_koreksi_total_chk" CHECK ("total" > 0),
  CONSTRAINT "nota_koreksi_sumber_chk" CHECK ("sumber" IN ('Pengembalian')),
  CONSTRAINT "nota_koreksi_invoice_id_fkey" FOREIGN KEY ("invoice_id")
    REFERENCES "billing"."invoice" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "nota_koreksi_nomor_key" ON "billing"."nota_koreksi" ("nomor");
CREATE UNIQUE INDEX "nota_koreksi_sumber_sumber_id_key" ON "billing"."nota_koreksi" ("sumber", "sumber_id");
CREATE INDEX "nota_koreksi_invoice_id_idx" ON "billing"."nota_koreksi" ("invoice_id");

CREATE TABLE "billing"."nota_koreksi_item" (
  "id" UUID NOT NULL,
  "nota_id" UUID NOT NULL,
  "source_ref" TEXT NOT NULL,
  "nama" TEXT NOT NULL,
  "kategori" TEXT NOT NULL,
  "qty" INTEGER NOT NULL,
  "satuan" TEXT NOT NULL,
  "nilai" INTEGER NOT NULL,
  CONSTRAINT "nota_koreksi_item_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "nota_koreksi_item_chk" CHECK ("qty" > 0 AND "nilai" >= 0),
  CONSTRAINT "nota_koreksi_item_nota_id_fkey" FOREIGN KEY ("nota_id")
    REFERENCES "billing"."nota_koreksi" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "nota_koreksi_item_nota_id_idx" ON "billing"."nota_koreksi_item" ("nota_id");

CREATE FUNCTION "billing"."tolak_ubah_nota_koreksi"() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '%.% bersifat append-only: % ditolak', TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP;
END;
$$;

CREATE TRIGGER "nota_koreksi_tetap" BEFORE UPDATE OR DELETE ON "billing"."nota_koreksi"
  FOR EACH ROW EXECUTE FUNCTION "billing"."tolak_ubah_nota_koreksi"();
CREATE TRIGGER "nota_koreksi_item_tetap" BEFORE UPDATE OR DELETE ON "billing"."nota_koreksi_item"
  FOR EACH ROW EXECUTE FUNCTION "billing"."tolak_ubah_nota_koreksi"();
