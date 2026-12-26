CREATE TABLE "medicalrecord"."farmasi_klinis" (
  "id" UUID NOT NULL,
  "kunjungan_id" UUID NOT NULL,
  "jenis" TEXT NOT NULL,
  "obat" JSONB NOT NULL,
  "isi" JSONB NOT NULL,
  "cppt_id" UUID,
  "alergi_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  "oleh" TEXT NOT NULL,
  "author_user_id" UUID NOT NULL,
  "author_pegawai_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(3),
  "deleted_oleh" TEXT,
  "alasan_hapus" TEXT,
  CONSTRAINT "farmasi_klinis_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "farmasi_klinis_kunjungan_id_fkey" FOREIGN KEY ("kunjungan_id") REFERENCES "encounter"."kunjungan"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "farmasi_klinis_jenis_chk" CHECK ("jenis" IN ('Pemantauan', 'EfekSamping', 'Masalah')),
  CONSTRAINT "farmasi_klinis_isi_chk" CHECK (jsonb_typeof("obat") = 'array' AND jsonb_typeof("isi") = 'object'),
  CONSTRAINT "farmasi_klinis_hapus_chk" CHECK ("deleted_at" IS NULL OR btrim(COALESCE("alasan_hapus", '')) <> '')
);

CREATE INDEX "farmasi_klinis_kunjungan_id_deleted_at_created_at_idx" ON "medicalrecord"."farmasi_klinis"("kunjungan_id", "deleted_at", "created_at");

CREATE TABLE "medicalrecord"."farmasi_klinis_lanjutan" (
  "id" UUID NOT NULL,
  "catatan_id" UUID NOT NULL,
  "jenis" TEXT NOT NULL,
  "waktu" TIMESTAMPTZ(3) NOT NULL,
  "isi" JSONB NOT NULL,
  "cppt_id" UUID,
  "oleh" TEXT NOT NULL,
  "author_user_id" UUID NOT NULL,
  "author_pegawai_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(3),
  "deleted_oleh" TEXT,
  "alasan_hapus" TEXT,
  CONSTRAINT "farmasi_klinis_lanjutan_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "farmasi_klinis_lanjutan_catatan_id_fkey" FOREIGN KEY ("catatan_id") REFERENCES "medicalrecord"."farmasi_klinis"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "farmasi_klinis_lanjutan_jenis_chk" CHECK ("jenis" IN ('Hasil', 'Selesai', 'Perkembangan', 'Pelaporan', 'Tanggapan')),
  CONSTRAINT "farmasi_klinis_lanjutan_hapus_chk" CHECK ("deleted_at" IS NULL OR btrim(COALESCE("alasan_hapus", '')) <> '')
);

CREATE INDEX "farmasi_klinis_lanjutan_catatan_id_deleted_at_waktu_idx" ON "medicalrecord"."farmasi_klinis_lanjutan"("catatan_id", "deleted_at", "waktu");
