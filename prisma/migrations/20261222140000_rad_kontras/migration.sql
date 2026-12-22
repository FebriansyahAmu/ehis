-- Keamanan media kontras di Radiologi: skrining (append-only, terbaru berlaku), pemberian zat, dan reaksi
-- per PASIEN (terbaca lintas kunjungan). Dulu tab Alergi Kontras hanya acuan tanpa penyimpanan. Additive.

CREATE TABLE "medicalrecord"."rad_kontras_skrining" (
  "id" UUID NOT NULL,
  "rad_order_id" UUID NOT NULL,
  "kunjungan_id" UUID NOT NULL,
  "golongan" TEXT NOT NULL,
  "isian" JSONB NOT NULL,
  "egfr" INTEGER,
  "rekomendasi" JSONB NOT NULL,
  "tingkat" TEXT NOT NULL,
  "keputusan" TEXT NOT NULL,
  "pencegahan" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "regimen" TEXT,
  "alasan" TEXT,
  "dokter_pegawai_id" UUID,
  "dokter_nama" TEXT,
  "petugas" TEXT NOT NULL,
  "author_user_id" UUID,
  "author_pegawai_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "rad_kontras_skrining_pkey" PRIMARY KEY ("id"),
  -- Lanjut pada risiko tinggi selalu atas nama dokter; pada larangan juga beralasan.
  CONSTRAINT "rad_kontras_skrining_keputusan_chk" CHECK (
    "keputusan" <> 'lanjut' OR "tingkat" NOT IN ('dokter', 'larang')
    OR ("dokter_nama" IS NOT NULL AND ("tingkat" <> 'larang' OR "alasan" IS NOT NULL))
  )
);
CREATE INDEX "rad_kontras_skrining_rad_order_id_created_at_idx" ON "medicalrecord"."rad_kontras_skrining"("rad_order_id", "created_at");
ALTER TABLE "medicalrecord"."rad_kontras_skrining" ADD CONSTRAINT "rad_kontras_skrining_rad_order_id_fkey"
  FOREIGN KEY ("rad_order_id") REFERENCES "medicalrecord"."rad_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "medicalrecord"."rad_kontras_pemberian" (
  "id" UUID NOT NULL,
  "rad_order_id" UUID NOT NULL,
  "kunjungan_id" UUID NOT NULL,
  "golongan" TEXT NOT NULL,
  "zat" TEXT NOT NULL,
  "konsentrasi" TEXT,
  "dosis_ml" DOUBLE PRECISION NOT NULL,
  "rute" TEXT NOT NULL,
  "no_batch" TEXT,
  "diberikan_at" TIMESTAMPTZ(3) NOT NULL,
  "alasan_zat" TEXT,
  "observasi_hasil" TEXT,
  "observasi_at" TIMESTAMPTZ(3),
  "observasi_oleh" TEXT,
  "petugas" TEXT NOT NULL,
  "author_user_id" UUID,
  "author_pegawai_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(3),
  "dihapus_oleh" TEXT,
  "alasan_hapus" TEXT,
  CONSTRAINT "rad_kontras_pemberian_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "rad_kontras_pemberian_dosis_chk" CHECK ("dosis_ml" > 0),
  CONSTRAINT "rad_kontras_pemberian_hapus_chk" CHECK ("deleted_at" IS NULL OR "alasan_hapus" IS NOT NULL)
);
CREATE INDEX "rad_kontras_pemberian_rad_order_id_deleted_at_idx" ON "medicalrecord"."rad_kontras_pemberian"("rad_order_id", "deleted_at");
ALTER TABLE "medicalrecord"."rad_kontras_pemberian" ADD CONSTRAINT "rad_kontras_pemberian_rad_order_id_fkey"
  FOREIGN KEY ("rad_order_id") REFERENCES "medicalrecord"."rad_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "medicalrecord"."reaksi_kontras" (
  "id" UUID NOT NULL,
  "pasien_id" UUID NOT NULL,
  "kunjungan_id" UUID NOT NULL,
  "rad_order_id" UUID NOT NULL,
  "pemberian_id" UUID,
  "golongan" TEXT NOT NULL,
  "zat" TEXT,
  "waktu_riwayat" TEXT,
  "mulai_at" TIMESTAMPTZ(3),
  "awitan" TEXT NOT NULL,
  "gejala" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "jenis" TEXT NOT NULL,
  "derajat" TEXT NOT NULL,
  "bahaya_kulit" BOOLEAN NOT NULL DEFAULT false,
  "penanganan" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "vital" JSONB,
  "luaran" TEXT NOT NULL,
  "triptase" BOOLEAN NOT NULL DEFAULT false,
  "rujuk_alergi" BOOLEAN NOT NULL DEFAULT false,
  "catatan" TEXT,
  "asesmen_alergi_id" UUID,
  "petugas" TEXT NOT NULL,
  "author_user_id" UUID,
  "author_pegawai_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(3),
  "dihapus_oleh" TEXT,
  "alasan_hapus" TEXT,
  CONSTRAINT "reaksi_kontras_pkey" PRIMARY KEY ("id"),
  -- Kejadian di RS ini selalu menyebut zat & waktu mulai; riwayat boleh tidak lengkap.
  CONSTRAINT "reaksi_kontras_kejadian_chk" CHECK ("pemberian_id" IS NULL OR ("zat" IS NOT NULL AND "mulai_at" IS NOT NULL AND cardinality("gejala") > 0)),
  CONSTRAINT "reaksi_kontras_hapus_chk" CHECK ("deleted_at" IS NULL OR "alasan_hapus" IS NOT NULL)
);
CREATE INDEX "reaksi_kontras_pasien_id_deleted_at_idx" ON "medicalrecord"."reaksi_kontras"("pasien_id", "deleted_at");
ALTER TABLE "medicalrecord"."reaksi_kontras" ADD CONSTRAINT "reaksi_kontras_pasien_id_fkey"
  FOREIGN KEY ("pasien_id") REFERENCES "pendaftaran"."pasien"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "medicalrecord"."reaksi_kontras" ADD CONSTRAINT "reaksi_kontras_rad_order_id_fkey"
  FOREIGN KEY ("rad_order_id") REFERENCES "medicalrecord"."rad_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "medicalrecord"."reaksi_kontras" ADD CONSTRAINT "reaksi_kontras_pemberian_id_fkey"
  FOREIGN KEY ("pemberian_id") REFERENCES "medicalrecord"."rad_kontras_pemberian"("id") ON DELETE SET NULL ON UPDATE CASCADE;
