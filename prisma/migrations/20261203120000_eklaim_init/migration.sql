-- eklaim — schema baru (Klaim JKN lewat E-Klaim 5.10.x, docs/EKLAIM-WS-CONTRACTS.md §6 C-S01–C-S08).
-- DDL ditulis Prisma-exact (pola fhir_init/billing_init) + 2 indeks unik PARSIAL (baris hidup saja) yang
-- tidak bisa dinyatakan di Prisma + seed peta tarif_rs bawaan (C-D03).
-- Terapkan: `npx prisma db execute --file prisma/migrations/20261203120000_eklaim_init/migration.sql`
--           lalu `npx prisma migrate resolve --applied 20261203120000_eklaim_init`.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "eklaim";

-- CreateTable
CREATE TABLE "eklaim"."klaim" (
    "id" UUID NOT NULL,
    "no_sep" TEXT NOT NULL,
    "kunjungan_utama_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "payor_id" TEXT NOT NULL DEFAULT '3',
    "payor_cd" TEXT NOT NULL DEFAULT 'JKN',
    "jenis_rawat" TEXT NOT NULL,
    "kelas_hak" TEXT NOT NULL,
    "tahap" TEXT NOT NULL DEFAULT 'Draft',
    "status_bpjs" TEXT,
    "eklaim_patient_id" TEXT,
    "eklaim_admission_id" TEXT,
    "hospital_admission_id" TEXT,
    "idrg_final_at" TIMESTAMPTZ(3),
    "inacbg_final_at" TIMESTAMPTZ(3),
    "final_at" TIMESTAMPTZ(3),
    "final_by" TEXT,
    "kirim_status" TEXT NOT NULL DEFAULT 'belum',
    "kirim_keterangan" TEXT,
    "terkirim_kemkes_at" TIMESTAMPTZ(3),
    "terkirim_bpjs_at" TIMESTAMPTZ(3),
    "data_hash" TEXT,
    "data_dikirim_at" TIMESTAMPTZ(3),
    "basi" BOOLEAN NOT NULL DEFAULT false,
    "basi_alasan" TEXT,
    "galat" JSONB,
    "koder_nama" TEXT,
    "koder_user_id" UUID,
    "last_pulled_at" TIMESTAMPTZ(3),
    "created_by" TEXT,
    "author_user_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "alasan_hapus" TEXT,
    "dihapus_oleh" TEXT,

    CONSTRAINT "klaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eklaim"."klaim_kunjungan" (
    "id" UUID NOT NULL,
    "klaim_id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "peran" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "klaim_kunjungan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eklaim"."koding" (
    "id" UUID NOT NULL,
    "klaim_id" UUID NOT NULL,
    "sistem" TEXT NOT NULL,
    "jenis" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL,
    "kode" TEXT NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL DEFAULT 1,
    "grup_setting" INTEGER,
    "sumber_tabel" TEXT,
    "sumber_id" UUID,
    "sumber_klinis" TEXT,
    "im_tidak_berlaku" BOOLEAN NOT NULL DEFAULT false,
    "author_nama" TEXT,
    "author_pegawai_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "koding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eklaim"."grouping_run" (
    "id" UUID NOT NULL,
    "klaim_id" UUID NOT NULL,
    "sistem" TEXT NOT NULL,
    "stage" INTEGER NOT NULL,
    "pilihan" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "kode_hasil" TEXT NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "mdc" TEXT,
    "cost_weight" DECIMAL(10,4),
    "tarif" INTEGER NOT NULL,
    "valid" BOOLEAN NOT NULL,
    "opsi" JSONB NOT NULL DEFAULT '[]',
    "status_cd" TEXT,
    "respons" JSONB,
    "logic_version" TEXT,
    "script_version" TEXT,
    "oleh_nama" TEXT,
    "oleh_user_id" UUID,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grouping_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eklaim"."data_snapshot" (
    "id" UUID NOT NULL,
    "klaim_id" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "tarif_rs" JSONB NOT NULL,
    "invoice_refs" JSONB NOT NULL,
    "hash" TEXT NOT NULL,
    "dikirim_at" TIMESTAMPTZ(3) NOT NULL,
    "oleh_nama" TEXT,
    "oleh_user_id" UUID,

    CONSTRAINT "data_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eklaim"."status_bpjs" (
    "id" UUID NOT NULL,
    "klaim_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "keterangan" TEXT,
    "sumber" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "oleh_nama" TEXT,
    "oleh_user_id" UUID,

    CONSTRAINT "status_bpjs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eklaim"."audit_log" (
    "id" UUID NOT NULL,
    "klaim_id" UUID,
    "method" TEXT NOT NULL,
    "no_sep_hash" TEXT,
    "request_hash" TEXT,
    "sukses" BOOLEAN NOT NULL,
    "kode" TEXT,
    "error_no" TEXT,
    "galat_kelas" TEXT,
    "durasi_ms" INTEGER NOT NULL,
    "percobaan" INTEGER NOT NULL DEFAULT 1,
    "actor" TEXT NOT NULL,
    "actor_role" TEXT NOT NULL,
    "actor_nama" TEXT,
    "mode" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eklaim"."konfigurasi" (
    "id" TEXT NOT NULL DEFAULT 'eklaim',
    "base_url" TEXT,
    "kunci_enc" TEXT,
    "kunci_diubah_at" TIMESTAMPTZ(3),
    "kode_tarif" TEXT,
    "bulan_wajib_rme" TEXT,
    "status_koneksi" TEXT,
    "diperiksa_at" TIMESTAMPTZ(3),
    "versi_eklaim" TEXT,
    "galat_koneksi" TEXT,
    "diubah_oleh" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "konfigurasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eklaim"."tarif_rs_peta" (
    "id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "nilai" TEXT NOT NULL,
    "kunci" TEXT NOT NULL,
    "catatan" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tarif_rs_peta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "klaim_no_sep_idx" ON "eklaim"."klaim"("no_sep");
CREATE INDEX "klaim_tahap_updated_at_idx" ON "eklaim"."klaim"("tahap", "updated_at");
CREATE INDEX "klaim_patient_id_idx" ON "eklaim"."klaim"("patient_id");
CREATE INDEX "klaim_kunjungan_utama_id_idx" ON "eklaim"."klaim"("kunjungan_utama_id");
CREATE INDEX "klaim_kunjungan_klaim_id_idx" ON "eklaim"."klaim_kunjungan"("klaim_id");
CREATE INDEX "klaim_kunjungan_kunjungan_id_idx" ON "eklaim"."klaim_kunjungan"("kunjungan_id");
CREATE INDEX "koding_klaim_id_sistem_jenis_deleted_at_idx" ON "eklaim"."koding"("klaim_id", "sistem", "jenis", "deleted_at");
CREATE INDEX "grouping_run_klaim_id_sistem_at_idx" ON "eklaim"."grouping_run"("klaim_id", "sistem", "at");
CREATE INDEX "data_snapshot_klaim_id_dikirim_at_idx" ON "eklaim"."data_snapshot"("klaim_id", "dikirim_at");
CREATE INDEX "status_bpjs_klaim_id_tanggal_idx" ON "eklaim"."status_bpjs"("klaim_id", "tanggal");
CREATE INDEX "audit_log_klaim_id_at_idx" ON "eklaim"."audit_log"("klaim_id", "at");
CREATE INDEX "audit_log_method_at_idx" ON "eklaim"."audit_log"("method", "at");
CREATE UNIQUE INDEX "tarif_rs_peta_jenis_nilai_key" ON "eklaim"."tarif_rs_peta"("jenis", "nilai");

-- Indeks unik PARSIAL (tidak dinyatakan di Prisma): 1 klaim hidup per SEP, 1 klaim hidup per kunjungan.
CREATE UNIQUE INDEX "klaim_no_sep_hidup_key" ON "eklaim"."klaim"("no_sep") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "klaim_kunjungan_kunjungan_hidup_key" ON "eklaim"."klaim_kunjungan"("kunjungan_id") WHERE "deleted_at" IS NULL;

-- AddForeignKey
ALTER TABLE "eklaim"."klaim_kunjungan" ADD CONSTRAINT "klaim_kunjungan_klaim_id_fkey" FOREIGN KEY ("klaim_id") REFERENCES "eklaim"."klaim"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "eklaim"."koding" ADD CONSTRAINT "koding_klaim_id_fkey" FOREIGN KEY ("klaim_id") REFERENCES "eklaim"."klaim"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "eklaim"."grouping_run" ADD CONSTRAINT "grouping_run_klaim_id_fkey" FOREIGN KEY ("klaim_id") REFERENCES "eklaim"."klaim"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "eklaim"."data_snapshot" ADD CONSTRAINT "data_snapshot_klaim_id_fkey" FOREIGN KEY ("klaim_id") REFERENCES "eklaim"."klaim"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "eklaim"."status_bpjs" ADD CONSTRAINT "status_bpjs_klaim_id_fkey" FOREIGN KEY ("klaim_id") REFERENCES "eklaim"."klaim"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed peta tarif_rs bawaan (C-D03). Casemix/keuangan boleh mengubah baris; ON CONFLICT agar idempoten.
INSERT INTO "eklaim"."tarif_rs_peta" ("id","jenis","nilai","kunci","catatan","updated_at") VALUES
  (gen_random_uuid(), 'kategori_billing',  'Lab',                'laboratorium',      NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_billing',  'Rad',                'radiologi',         NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_billing',  'Administrasi',       'konsultasi',        'Bawaan PRD Q-E5 — konfirmasi keuangan', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_billing',  'Jasa Dokter',        'tenaga_ahli',       NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Prosedur_Non_Bedah', 'prosedur_non_bedah', NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Tindakan_Medis',     'prosedur_non_bedah', NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Tindakan_Invasif',   'prosedur_non_bedah', NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Resusitasi',         'prosedur_non_bedah', NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Diagnostik',         'prosedur_non_bedah', NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Obstetri',           'prosedur_non_bedah', NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Pediatrik',          'prosedur_non_bedah', NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Spesialistik',       'prosedur_non_bedah', NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Non_Kategori',       'prosedur_non_bedah', 'Bawaan — tinjau per katalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Bedah_Minor',        'prosedur_bedah',    NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Bedah_Mayor',        'prosedur_bedah',    NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Bedah_Khusus',       'prosedur_bedah',    NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Prosedur_Bedah',     'prosedur_bedah',    NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Anestesi',           'prosedur_bedah',    'Bawaan PRD Q-E5 — konfirmasi keuangan', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Konsultasi',         'konsultasi',        NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kategori_tindakan', 'Keperawatan',        'keperawatan',       NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kelas_akomodasi',   'ICU',                'rawat_intensif',    NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kelas_akomodasi',   'HCU',                'rawat_intensif',    NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'kelas_akomodasi',   '*',                  'kamar',             'Semua kelas non-intensif', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'sumber_obat',       'resep',              'obat',              'Penanda obat kronis/kemoterapi di master Obat belum ada', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'sumber_obat',       'bmhp',               'bmhp',              NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'sumber_obat',       'bmhp_implan',        'alkes',             'BMHP ber-flag implan', CURRENT_TIMESTAMP)
ON CONFLICT ("jenis","nilai") DO NOTHING;
