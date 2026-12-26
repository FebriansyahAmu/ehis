ALTER TABLE "medicalrecord"."resep_telaah"
  ADD COLUMN "alergi" JSONB,
  ADD COLUMN "alasan_alergi" TEXT,
  ADD CONSTRAINT "resep_telaah_alergi_chk" CHECK (
    "alergi" IS NULL OR "alasan_alergi" IS NOT NULL OR "hasil" <> 'Disetujui'
  );

ALTER TABLE "medicalrecord"."resep_dispensing"
  ADD COLUMN "penerima_jenis" TEXT,
  ADD COLUMN "penerima_nama" TEXT,
  ADD COLUMN "penerima_hubungan" TEXT,
  ADD COLUMN "penerima_pegawai_id" UUID,
  ADD COLUMN "petugas2_nar_profesi" TEXT,
  ADD COLUMN "petugas2_nar_bukti" UUID,
  ADD CONSTRAINT "resep_dispensing_penerima_chk" CHECK (
    ("penerima_jenis" IS NULL) = ("penerima_nama" IS NULL)
    AND ("penerima_jenis" IS NULL OR "penerima_jenis" IN ('Petugas', 'Pasien', 'Keluarga'))
    AND ("penerima_jenis" IS DISTINCT FROM 'Petugas' OR "penerima_pegawai_id" IS NOT NULL)
  );

CREATE UNIQUE INDEX "resep_dispensing_petugas2_nar_bukti_key" ON "medicalrecord"."resep_dispensing" ("petugas2_nar_bukti");

CREATE TABLE "medicalrecord"."resep_dispensing_batch" (
  "id" UUID NOT NULL,
  "dispensing_id" UUID NOT NULL,
  "resep_item_id" UUID NOT NULL,
  "batch_id" UUID,
  "batch_no" TEXT NOT NULL,
  "kedaluwarsa" DATE,
  "jumlah" INTEGER NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "resep_dispensing_batch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "resep_dispensing_batch_jumlah_chk" CHECK ("jumlah" > 0),
  CONSTRAINT "resep_dispensing_batch_dispensing_id_fkey" FOREIGN KEY ("dispensing_id")
    REFERENCES "medicalrecord"."resep_dispensing" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "resep_dispensing_batch_dispensing_id_idx" ON "medicalrecord"."resep_dispensing_batch" ("dispensing_id");
CREATE INDEX "resep_dispensing_batch_resep_item_id_idx" ON "medicalrecord"."resep_dispensing_batch" ("resep_item_id");
CREATE INDEX "resep_dispensing_batch_batch_no_idx" ON "medicalrecord"."resep_dispensing_batch" ("batch_no");

ALTER TABLE "medicalrecord"."mar_entry"
  ADD COLUMN "jumlah" INTEGER,
  ADD COLUMN "sisa" TEXT,
  ADD COLUMN "sisa_jumlah" DECIMAL(10,3),
  ADD COLUMN "sisa_satuan" TEXT,
  ADD COLUMN "sisa_cara" TEXT,
  ADD COLUMN "perawat2_bukti" UUID;

UPDATE "medicalrecord"."mar_entry"
SET "jumlah" = 1
WHERE "status" = 'Diberikan' AND "sumber_obat" IN ('TroliEmergensi', 'StokRuangan');

ALTER TABLE "medicalrecord"."mar_entry"
  ADD CONSTRAINT "mar_entry_jumlah_chk" CHECK ("jumlah" IS NULL OR "jumlah" > 0),
  ADD CONSTRAINT "mar_entry_sisa_chk" CHECK (
    ("sisa" IS NULL OR "sisa" IN ('Habis', 'Dibuang'))
    AND ("sisa" IS NOT DISTINCT FROM 'Dibuang') = ("sisa_jumlah" IS NOT NULL)
    AND ("sisa_jumlah" IS NULL) = ("sisa_satuan" IS NULL)
    AND ("sisa_jumlah" IS NULL) = ("sisa_cara" IS NULL)
    AND ("sisa_jumlah" IS NULL OR ("sisa_jumlah" > 0 AND "perawat2_pegawai_id" IS NOT NULL))
  );

CREATE INDEX "mar_entry_resep_item_id_idx" ON "medicalrecord"."mar_entry" ("resep_item_id");
CREATE INDEX "mar_entry_dari_ruangan_idx" ON "medicalrecord"."mar_entry" ("resep_item_id")
  WHERE "sumber_obat" IN ('TroliEmergensi', 'StokRuangan');
CREATE UNIQUE INDEX "mar_entry_perawat2_bukti_key" ON "medicalrecord"."mar_entry" ("perawat2_bukti");

CREATE TABLE "medicalrecord"."penggantian_obat" (
  "id" UUID NOT NULL,
  "kunjungan_id" UUID NOT NULL,
  "resep_item_id" UUID NOT NULL,
  "nama_obat" TEXT NOT NULL,
  "jumlah" INTEGER NOT NULL,
  "lewat" TEXT NOT NULL,
  "batch_no" TEXT,
  "kedaluwarsa" DATE,
  "petugas" TEXT NOT NULL,
  "pendamping" TEXT,
  "pendamping_profesi" TEXT,
  "pendamping_pegawai_id" UUID,
  "pendamping_bukti" UUID,
  "author_user_id" UUID,
  "author_pegawai_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "penggantian_obat_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "penggantian_obat_jumlah_chk" CHECK ("jumlah" > 0),
  CONSTRAINT "penggantian_obat_lewat_chk" CHECK ("lewat" IN ('Depo', 'Resep')),
  CONSTRAINT "penggantian_obat_kunjungan_id_fkey" FOREIGN KEY ("kunjungan_id")
    REFERENCES "encounter"."kunjungan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "penggantian_obat_kunjungan_id_idx" ON "medicalrecord"."penggantian_obat" ("kunjungan_id");
CREATE INDEX "penggantian_obat_resep_item_id_idx" ON "medicalrecord"."penggantian_obat" ("resep_item_id");
CREATE UNIQUE INDEX "penggantian_obat_pendamping_bukti_key" ON "medicalrecord"."penggantian_obat" ("pendamping_bukti");

ALTER TABLE "medicalrecord"."pengembalian_obat"
  ADD COLUMN "apoteker_user_id" UUID,
  ADD COLUMN "saksi" TEXT,
  ADD COLUMN "saksi_pegawai_id" UUID,
  ADD COLUMN "saksi_bukti" UUID;

CREATE UNIQUE INDEX "pengembalian_obat_saksi_bukti_key" ON "medicalrecord"."pengembalian_obat" ("saksi_bukti");

ALTER TABLE "medicalrecord"."pengembalian_obat_item"
  ADD COLUMN "jumlah_diterima" INTEGER,
  ADD COLUMN "kondisi_diterima" TEXT,
  ADD COLUMN "dikreditkan" BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT "pengembalian_obat_item_diterima_chk" CHECK (
    ("jumlah_diterima" IS NULL) = ("kondisi_diterima" IS NULL)
    AND ("jumlah_diterima" IS NULL OR "jumlah_diterima" >= 0)
    AND (NOT "dikreditkan" OR "kondisi_diterima" IS NOT DISTINCT FROM 'Baik')
  );

CREATE INDEX "pengembalian_obat_item_resep_item_id_idx" ON "medicalrecord"."pengembalian_obat_item" ("resep_item_id");

CREATE TABLE "medicalrecord"."resep_item_instruksi" (
  "id" UUID NOT NULL,
  "kunjungan_id" UUID NOT NULL,
  "resep_item_id" UUID NOT NULL,
  "jenis" TEXT NOT NULL,
  "berlaku_sampai" TIMESTAMPTZ(3),
  "sumber" TEXT NOT NULL,
  "dokter" TEXT NOT NULL,
  "dokter_pegawai_id" UUID,
  "pencatat" TEXT NOT NULL,
  "author_user_id" UUID,
  "author_pegawai_id" UUID,
  "dikonfirmasi_at" TIMESTAMPTZ(3),
  "dikonfirmasi_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "resep_item_instruksi_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "resep_item_instruksi_jenis_chk" CHECK (
    "jenis" IN ('Henti', 'Lanjut') AND ("jenis" = 'Lanjut') = ("berlaku_sampai" IS NOT NULL)
  ),
  CONSTRAINT "resep_item_instruksi_sumber_chk" CHECK (
    "sumber" IN ('Langsung', 'Lisan', 'Telepon') AND ("sumber" = 'Langsung' OR "dokter_pegawai_id" IS NOT NULL)
  ),
  CONSTRAINT "resep_item_instruksi_resep_item_id_fkey" FOREIGN KEY ("resep_item_id")
    REFERENCES "medicalrecord"."resep_item" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "resep_item_instruksi_kunjungan_id_fkey" FOREIGN KEY ("kunjungan_id")
    REFERENCES "encounter"."kunjungan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "resep_item_instruksi_resep_item_id_created_at_idx" ON "medicalrecord"."resep_item_instruksi" ("resep_item_id", "created_at");
CREATE INDEX "resep_item_instruksi_kunjungan_id_idx" ON "medicalrecord"."resep_item_instruksi" ("kunjungan_id");

ALTER TABLE "master"."rs_profil"
  ADD COLUMN "obat_berhenti_otomatis" TEXT[] NOT NULL DEFAULT ARRAY['Antibiotik', 'Narkotika', 'Psikotropika']::TEXT[];

CREATE VIEW "medicalrecord"."resep_item_troli" AS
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
  SELECT SUM(penggantian."jumlah") AS "jumlah"
  FROM "medicalrecord"."penggantian_obat" AS penggantian
  WHERE penggantian."resep_item_id" = item."id"
) AS ganti ON TRUE;

CREATE VIEW "medicalrecord"."resep_item_tagihan" AS
SELECT
  item."id" AS "resep_item_id",
  resep."id" AS "resep_order_id",
  resep."kunjungan_id",
  item."harga",
  GREATEST(
    CASE
      WHEN item."henti_sebelum_serah" OR resep."status" IN ('Dibatalkan', 'Ditolak', 'Dikembalikan') THEN 0
      ELSE item."jumlah" - COALESCE(kembali."jumlah", 0)
    END,
    troli."dipakai",
    0
  )::INTEGER AS "jumlah"
FROM "medicalrecord"."resep_item" AS item
JOIN "medicalrecord"."resep_order" AS resep ON resep."id" = item."resep_order_id" AND resep."deleted_at" IS NULL
JOIN "medicalrecord"."resep_item_troli" AS troli ON troli."resep_item_id" = item."id"
LEFT JOIN LATERAL (
  SELECT SUM(baris."jumlah_diterima") AS "jumlah"
  FROM "medicalrecord"."pengembalian_obat_item" AS baris
  WHERE baris."resep_item_id" = item."id" AND baris."dikreditkan"
) AS kembali ON TRUE;
