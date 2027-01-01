CREATE TABLE "medicalrecord"."rencana_pantau" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "aksi" TEXT NOT NULL,
    "menggantikan_id" UUID,
    "jeda_menit" INTEGER,
    "jeda_perawat_menit" INTEGER,
    "map_min" INTEGER,
    "map_maks" INTEGER,
    "rass_min" INTEGER,
    "rass_maks" INTEGER,
    "spo2_min" INTEGER,
    "spo2_maks" INTEGER,
    "catatan" TEXT,
    "alasan" TEXT,
    "ruangan_nama" TEXT NOT NULL,
    "dokter" TEXT,
    "dokter_pegawai_id" UUID,
    "petugas" TEXT NOT NULL,
    "author_user_id" UUID,
    "author_pegawai_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rencana_pantau_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "rencana_pantau_aksi_chk" CHECK ("aksi" IN ('Tetapkan', 'Percepat', 'Kembalikan')),
    CONSTRAINT "rencana_pantau_dokter_chk" CHECK ("aksi" <> 'Tetapkan' OR ("dokter" IS NOT NULL AND "dokter_pegawai_id" IS NOT NULL)),
    CONSTRAINT "rencana_pantau_alasan_chk" CHECK ("aksi" = 'Tetapkan' OR "alasan" IS NOT NULL),
    CONSTRAINT "rencana_pantau_kembalikan_chk" CHECK ("aksi" <> 'Kembalikan' OR "menggantikan_id" IS NOT NULL),
    CONSTRAINT "rencana_pantau_percepat_chk" CHECK (("aksi" = 'Percepat') = ("jeda_perawat_menit" IS NOT NULL)),
    CONSTRAINT "rencana_pantau_jeda_chk" CHECK (
        "jeda_menit" IN (15, 30, 60, 120, 240)
        AND "jeda_perawat_menit" IN (15, 30, 60, 120)
        AND "jeda_perawat_menit" < "jeda_menit"
    ),
    CONSTRAINT "rencana_pantau_map_chk" CHECK (
        ("map_maks" IS NULL OR "map_min" IS NOT NULL)
        AND "map_min" BETWEEN 20 AND 150 AND "map_maks" <= 150 AND "map_min" < "map_maks"
    ),
    CONSTRAINT "rencana_pantau_rass_chk" CHECK (
        num_nonnulls("rass_min", "rass_maks") <> 1
        AND "rass_min" >= -5 AND "rass_maks" <= 4 AND "rass_min" <= "rass_maks"
    ),
    CONSTRAINT "rencana_pantau_spo2_chk" CHECK (
        ("spo2_maks" IS NULL OR "spo2_min" IS NOT NULL)
        AND "spo2_min" BETWEEN 70 AND 100 AND "spo2_maks" <= 100 AND "spo2_min" < "spo2_maks"
    )
);

CREATE INDEX "rencana_pantau_kunjungan_id_created_at_idx" ON "medicalrecord"."rencana_pantau"("kunjungan_id", "created_at");
CREATE UNIQUE INDEX "rencana_pantau_menggantikan_id_key" ON "medicalrecord"."rencana_pantau"("menggantikan_id");

ALTER TABLE "medicalrecord"."rencana_pantau"
    ADD CONSTRAINT "rencana_pantau_kunjungan_id_fkey" FOREIGN KEY ("kunjungan_id")
    REFERENCES "encounter"."kunjungan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION "medicalrecord"."rencana_pantau_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'medicalrecord.rencana_pantau hanya bisa ditambah: % ditolak', TG_OP;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "rencana_pantau_append_only_row"
    BEFORE UPDATE OR DELETE ON "medicalrecord"."rencana_pantau"
    FOR EACH ROW EXECUTE FUNCTION "medicalrecord"."rencana_pantau_append_only"();

CREATE TRIGGER "rencana_pantau_append_only_truncate"
    BEFORE TRUNCATE ON "medicalrecord"."rencana_pantau"
    FOR EACH STATEMENT EXECUTE FUNCTION "medicalrecord"."rencana_pantau_append_only"();
