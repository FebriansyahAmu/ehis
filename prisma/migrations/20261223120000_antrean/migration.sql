CREATE SCHEMA IF NOT EXISTS "antrean";

CREATE TABLE "master"."jadwal_dokter" (
    "id" UUID NOT NULL,
    "dokter_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Aktif',
    "sumber" TEXT NOT NULL DEFAULT 'Manual',
    "synced_at" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "jadwal_dokter_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "jadwal_dokter_status_chk" CHECK ("status" IN ('Aktif', 'Cuti', 'Nonaktif')),
    CONSTRAINT "jadwal_dokter_sumber_chk" CHECK ("sumber" IN ('Manual', 'HFIS'))
);

CREATE TABLE "master"."jadwal_slot" (
    "id" UUID NOT NULL,
    "jadwal_id" UUID NOT NULL,
    "hari" INTEGER NOT NULL,
    "jam_mulai" TEXT NOT NULL,
    "jam_selesai" TEXT NOT NULL,
    "kuota_jkn" INTEGER NOT NULL DEFAULT 0,
    "kuota_non_jkn" INTEGER NOT NULL DEFAULT 0,
    "menit_per_pasien" INTEGER NOT NULL DEFAULT 10,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "jadwal_slot_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "jadwal_slot_hari_chk" CHECK ("hari" BETWEEN 1 AND 7),
    CONSTRAINT "jadwal_slot_jam_chk" CHECK (
        "jam_mulai" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "jam_selesai" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "jam_mulai" < "jam_selesai"
    ),
    CONSTRAINT "jadwal_slot_kuota_chk" CHECK ("kuota_jkn" BETWEEN 0 AND 500 AND "kuota_non_jkn" BETWEEN 0 AND 500),
    CONSTRAINT "jadwal_slot_menit_chk" CHECK ("menit_per_pasien" BETWEEN 1 AND 240)
);

CREATE TABLE "antrean"."poli" (
    "id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "kode" TEXT NOT NULL,
    "kode_bpjs" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "poli_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "poli_kode_chk" CHECK ("kode" ~ '^[A-Z]{3}$'),
    CONSTRAINT "poli_kode_bpjs_chk" CHECK ("kode_bpjs" IS NULL OR "kode_bpjs" ~ '^[A-Z0-9]{2,10}$')
);

CREATE TABLE "antrean"."pos" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "kelompok_pasien_baru" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pos_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "pos_kelompok_chk" CHECK ("kelompok_pasien_baru" <@ ARRAY['BPJS', 'Umum', 'Prioritas']::TEXT[])
);

CREATE TABLE "antrean"."pos_poli" (
    "pos_id" UUID NOT NULL,
    "poli_id" UUID NOT NULL,

    CONSTRAINT "pos_poli_pkey" PRIMARY KEY ("pos_id", "poli_id")
);

CREATE TABLE "antrean"."loket" (
    "id" UUID NOT NULL,
    "pos_id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "huruf" TEXT NOT NULL,
    "terima_nomor" BOOLEAN NOT NULL DEFAULT true,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "loket_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "loket_huruf_chk" CHECK ("huruf" ~ '^[A-Z]{1,2}$')
);

CREATE TABLE "antrean"."sesi_loket" (
    "id" UUID NOT NULL,
    "loket_id" UUID NOT NULL,
    "petugas" TEXT NOT NULL,
    "petugas_user_id" UUID NOT NULL,
    "jenis_pasien" TEXT NOT NULL DEFAULT 'Semua',
    "dibuka_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ditutup_at" TIMESTAMPTZ(3),

    CONSTRAINT "sesi_loket_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sesi_loket_jenis_pasien_chk" CHECK ("jenis_pasien" IN ('Semua', 'Baru', 'Lama')),
    CONSTRAINT "sesi_loket_waktu_chk" CHECK ("ditutup_at" IS NULL OR "ditutup_at" >= "dibuka_at")
);

CREATE TABLE "antrean"."antrean" (
    "id" UUID NOT NULL,
    "kodebooking" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "sumber" TEXT NOT NULL,
    "jenis_pasien" TEXT NOT NULL,
    "cara_bayar" TEXT NOT NULL,
    "prioritas" BOOLEAN NOT NULL DEFAULT false,
    "pasien_id" UUID,
    "poli_id" UUID,
    "dokter_id" UUID,
    "slot_id" UUID,
    "jenis_kunjungan" INTEGER,
    "nomor_referensi" TEXT,
    "awalan" TEXT NOT NULL,
    "angka" INTEGER NOT NULL,
    "loket_id" UUID,
    "estimasi_at" TIMESTAMPTZ(3),
    "status" TEXT NOT NULL DEFAULT 'Booked',
    "status_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "panggilan_ke" INTEGER NOT NULL DEFAULT 0,
    "dipanggil_at" TIMESTAMPTZ(3),
    "alasan_batal" TEXT,
    "didaftarkan_at" TIMESTAMPTZ(3),
    "didaftarkan_mode" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "antrean_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "antrean_kodebooking_chk" CHECK ("kodebooking" ~ '^[A-Z0-9]{8,32}$'),
    CONSTRAINT "antrean_sumber_chk" CHECK ("sumber" IN ('Onsite', 'MJKN', 'Website')),
    CONSTRAINT "antrean_jenis_pasien_chk" CHECK ("jenis_pasien" IN ('Baru', 'Lama')),
    CONSTRAINT "antrean_cara_bayar_chk" CHECK ("cara_bayar" IN ('BPJS', 'Umum')),
    CONSTRAINT "antrean_jenis_kunjungan_chk" CHECK ("jenis_kunjungan" IS NULL OR "jenis_kunjungan" BETWEEN 1 AND 4),
    CONSTRAINT "antrean_nomor_chk" CHECK ("awalan" ~ '^[A-Z]{1,3}$' AND "angka" > 0),
    CONSTRAINT "antrean_status_chk" CHECK ("status" IN (
        'Booked', 'MenungguAdmisi', 'DipanggilAdmisi', 'DilayaniAdmisi',
        'MenungguPoli', 'DipanggilPoli', 'DilayaniPoli',
        'MenungguFarmasi', 'DipanggilFarmasi', 'DilayaniFarmasi',
        'Selesai', 'TidakHadir', 'Batal'
    )),
    CONSTRAINT "antrean_panggilan_chk" CHECK ("panggilan_ke" >= 0),
    CONSTRAINT "antrean_didaftarkan_mode_chk" CHECK ("didaftarkan_mode" IS NULL OR "didaftarkan_mode" IN ('mock', 'sandbox', 'prod')),
    CONSTRAINT "antrean_pasien_lama_chk" CHECK ("jenis_pasien" = 'Baru' OR "pasien_id" IS NOT NULL),
    CONSTRAINT "antrean_tujuan_chk" CHECK ("loket_id" IS NOT NULL OR "poli_id" IS NOT NULL)
);

CREATE TABLE "antrean"."penghitung" (
    "tanggal" DATE NOT NULL,
    "awalan" TEXT NOT NULL,
    "angka" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "penghitung_pkey" PRIMARY KEY ("tanggal", "awalan")
);

CREATE TABLE "antrean"."task" (
    "id" UUID NOT NULL,
    "antrean_id" UUID NOT NULL,
    "taskid" INTEGER NOT NULL,
    "waktu" TIMESTAMPTZ(3) NOT NULL,
    "kirim" TEXT NOT NULL DEFAULT 'menunggu',
    "percobaan" INTEGER NOT NULL DEFAULT 0,
    "jadwal_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mulai_at" TIMESTAMPTZ(3),
    "terkirim_at" TIMESTAMPTZ(3),
    "mode" TEXT,
    "galat" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "task_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "task_taskid_chk" CHECK ("taskid" BETWEEN 1 AND 7 OR "taskid" = 99),
    CONSTRAINT "task_kirim_chk" CHECK ("kirim" IN ('menunggu', 'diproses', 'terkirim', 'gagal', 'tertahan', 'dilewati')),
    CONSTRAINT "task_mode_chk" CHECK ("mode" IS NULL OR "mode" IN ('mock', 'sandbox', 'prod')),
    CONSTRAINT "task_percobaan_chk" CHECK ("percobaan" >= 0)
);

CREATE TABLE "antrean"."riwayat" (
    "id" UUID NOT NULL,
    "antrean_id" UUID,
    "loket_id" UUID,
    "aksi" TEXT NOT NULL,
    "keterangan" TEXT,
    "data" JSONB,
    "oleh" TEXT NOT NULL,
    "oleh_user_id" UUID,
    "waktu" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "riwayat_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "riwayat_subjek_chk" CHECK ("antrean_id" IS NOT NULL OR "loket_id" IS NOT NULL)
);

CREATE UNIQUE INDEX "jadwal_dokter_dokter_id_location_id_key" ON "master"."jadwal_dokter"("dokter_id", "location_id");
CREATE INDEX "jadwal_dokter_location_id_idx" ON "master"."jadwal_dokter"("location_id");
CREATE INDEX "jadwal_slot_jadwal_id_hari_idx" ON "master"."jadwal_slot"("jadwal_id", "hari");

CREATE UNIQUE INDEX "poli_location_id_key" ON "antrean"."poli"("location_id");
CREATE UNIQUE INDEX "poli_kode_key" ON "antrean"."poli"("kode");
CREATE UNIQUE INDEX "pos_nama_hidup_key" ON "antrean"."pos"(lower("nama")) WHERE "deleted_at" IS NULL;
CREATE INDEX "pos_poli_poli_id_idx" ON "antrean"."pos_poli"("poli_id");
CREATE INDEX "loket_pos_id_idx" ON "antrean"."loket"("pos_id");
CREATE UNIQUE INDEX "loket_huruf_hidup_key" ON "antrean"."loket"("huruf") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "loket_nama_hidup_key" ON "antrean"."loket"("pos_id", lower("nama")) WHERE "deleted_at" IS NULL;
CREATE INDEX "sesi_loket_loket_id_dibuka_at_idx" ON "antrean"."sesi_loket"("loket_id", "dibuka_at");
CREATE UNIQUE INDEX "sesi_loket_terbuka_key" ON "antrean"."sesi_loket"("loket_id") WHERE "ditutup_at" IS NULL;
CREATE UNIQUE INDEX "sesi_loket_petugas_terbuka_key" ON "antrean"."sesi_loket"("petugas_user_id") WHERE "ditutup_at" IS NULL;

CREATE UNIQUE INDEX "antrean_kodebooking_key" ON "antrean"."antrean"("kodebooking");
CREATE UNIQUE INDEX "antrean_tanggal_awalan_angka_key" ON "antrean"."antrean"("tanggal", "awalan", "angka");
CREATE INDEX "antrean_tanggal_status_idx" ON "antrean"."antrean"("tanggal", "status");
CREATE INDEX "antrean_slot_id_tanggal_idx" ON "antrean"."antrean"("slot_id", "tanggal");
CREATE INDEX "antrean_pasien_id_tanggal_idx" ON "antrean"."antrean"("pasien_id", "tanggal");

CREATE UNIQUE INDEX "antrean_pasien_aktif_key" ON "antrean"."antrean"("pasien_id", "tanggal")
    WHERE "pasien_id" IS NOT NULL AND "status" NOT IN ('Selesai', 'TidakHadir', 'Batal');
CREATE INDEX "pasien_penjamin_nomor_hash_idx" ON "pendaftaran"."pasien_penjamin"("nomor_hash");

CREATE UNIQUE INDEX "task_antrean_id_taskid_key" ON "antrean"."task"("antrean_id", "taskid");
CREATE INDEX "task_kirim_jadwal_at_idx" ON "antrean"."task"("kirim", "jadwal_at");
CREATE INDEX "riwayat_antrean_id_waktu_idx" ON "antrean"."riwayat"("antrean_id", "waktu");
CREATE INDEX "riwayat_loket_id_waktu_idx" ON "antrean"."riwayat"("loket_id", "waktu");
CREATE INDEX "riwayat_aksi_waktu_idx" ON "antrean"."riwayat"("aksi", "waktu");

ALTER TABLE "master"."jadwal_dokter"
    ADD CONSTRAINT "jadwal_dokter_dokter_id_fkey" FOREIGN KEY ("dokter_id") REFERENCES "master"."dokter"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "jadwal_dokter_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "master"."location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "master"."jadwal_slot"
    ADD CONSTRAINT "jadwal_slot_jadwal_id_fkey" FOREIGN KEY ("jadwal_id") REFERENCES "master"."jadwal_dokter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "antrean"."poli"
    ADD CONSTRAINT "poli_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "master"."location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "antrean"."pos_poli"
    ADD CONSTRAINT "pos_poli_pos_id_fkey" FOREIGN KEY ("pos_id") REFERENCES "antrean"."pos"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "pos_poli_poli_id_fkey" FOREIGN KEY ("poli_id") REFERENCES "antrean"."poli"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "antrean"."loket"
    ADD CONSTRAINT "loket_pos_id_fkey" FOREIGN KEY ("pos_id") REFERENCES "antrean"."pos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "antrean"."sesi_loket"
    ADD CONSTRAINT "sesi_loket_loket_id_fkey" FOREIGN KEY ("loket_id") REFERENCES "antrean"."loket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "antrean"."antrean"
    ADD CONSTRAINT "antrean_pasien_id_fkey" FOREIGN KEY ("pasien_id") REFERENCES "pendaftaran"."pasien"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "antrean_poli_id_fkey" FOREIGN KEY ("poli_id") REFERENCES "antrean"."poli"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "antrean_dokter_id_fkey" FOREIGN KEY ("dokter_id") REFERENCES "master"."dokter"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "antrean_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "master"."jadwal_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "antrean_loket_id_fkey" FOREIGN KEY ("loket_id") REFERENCES "antrean"."loket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "antrean"."task"
    ADD CONSTRAINT "task_antrean_id_fkey" FOREIGN KEY ("antrean_id") REFERENCES "antrean"."antrean"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "antrean"."riwayat"
    ADD CONSTRAINT "riwayat_antrean_id_fkey" FOREIGN KEY ("antrean_id") REFERENCES "antrean"."antrean"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "riwayat_loket_id_fkey" FOREIGN KEY ("loket_id") REFERENCES "antrean"."loket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "encounter"."kunjungan"
    ADD CONSTRAINT "kunjungan_antrean_kodebooking_fkey" FOREIGN KEY ("antrean_kodebooking") REFERENCES "antrean"."antrean"("kodebooking") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION "antrean"."riwayat_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'antrean.riwayat bersifat append-only: % ditolak', TG_OP;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "riwayat_append_only_row"
    BEFORE UPDATE OR DELETE ON "antrean"."riwayat"
    FOR EACH ROW EXECUTE FUNCTION "antrean"."riwayat_append_only"();

CREATE TRIGGER "riwayat_append_only_truncate"
    BEFORE TRUNCATE ON "antrean"."riwayat"
    FOR EACH STATEMENT EXECUTE FUNCTION "antrean"."riwayat_append_only"();
