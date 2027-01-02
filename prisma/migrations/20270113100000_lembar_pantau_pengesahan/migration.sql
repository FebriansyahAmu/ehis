ALTER TABLE "medicalrecord"."rencana_pantau"
    ADD COLUMN "tidal_min" INTEGER,
    ADD COLUMN "tidal_maks" INTEGER,
    ADD COLUMN "dorong_maks" INTEGER;

ALTER TABLE "medicalrecord"."rencana_pantau"
    ADD CONSTRAINT "rencana_pantau_tidal_chk" CHECK (
        ("tidal_min" IS NULL OR "tidal_maks" IS NOT NULL)
        AND COALESCE("tidal_min" BETWEEN 3 AND 12, true)
        AND COALESCE("tidal_maks" BETWEEN 3 AND 12, true)
        AND COALESCE("tidal_min" < "tidal_maks", true)
    ),
    ADD CONSTRAINT "rencana_pantau_dorong_chk" CHECK ("dorong_maks" BETWEEN 5 AND 30);

ALTER TABLE "medicalrecord"."pantau_intensif"
    ADD COLUMN "vent_frekuensi" DECIMAL(3,1),
    ADD COLUMN "vent_amplitudo" INTEGER,
    ADD COLUMN "vent_rerata" DECIMAL(3,1);

ALTER TABLE "medicalrecord"."pantau_intensif"
    DROP CONSTRAINT "pantau_intensif_ventilator_chk",
    ADD CONSTRAINT "pantau_intensif_ventilator_chk" CHECK (
        CASE
            WHEN "vent_mode" IS NULL THEN num_nonnulls(
                "vent_tidal", "vent_laju", "vent_tekanan", "vent_peep", "vent_puncak", "vent_plato",
                "vent_frekuensi", "vent_amplitudo", "vent_rerata"
            ) = 0
            WHEN "vent_mode" = 'HFOV' THEN num_nonnulls("vent_tidal", "vent_laju", "vent_tekanan", "vent_peep", "vent_puncak", "vent_plato") = 0
            ELSE num_nonnulls("vent_frekuensi", "vent_amplitudo", "vent_rerata") = 0
        END
    ),
    ADD CONSTRAINT "pantau_intensif_hfov_batas_chk" CHECK (
        COALESCE("vent_frekuensi" BETWEEN 3 AND 20, true)
        AND COALESCE("vent_amplitudo" BETWEEN 5 AND 120, true)
        AND COALESCE("vent_rerata" BETWEEN 3 AND 55, true)
    );

ALTER TABLE "medicalrecord"."intake_output"
    ADD COLUMN "terapi_id" UUID,
    ADD COLUMN "mar_entry_id" UUID;

ALTER TABLE "medicalrecord"."intake_output"
    ADD CONSTRAINT "intake_output_terapi_id_fkey" FOREIGN KEY ("terapi_id")
    REFERENCES "medicalrecord"."terapi"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "intake_output_mar_entry_id_fkey" FOREIGN KEY ("mar_entry_id")
    REFERENCES "medicalrecord"."mar_entry"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "intake_output_asal_chk" CHECK (
        num_nonnulls("terapi_id", "mar_entry_id") = 0
        OR ("tipe" = 'intake' AND "mar_entry_id" IS NULL AND "kategori" IN ('IV', 'Transfusi'))
        OR ("tipe" = 'intake' AND "terapi_id" IS NULL AND "kategori" = 'IV')
    );

CREATE INDEX "intake_output_terapi_id_idx" ON "medicalrecord"."intake_output"("terapi_id");
CREATE UNIQUE INDEX "intake_output_mar_entry_berlaku_key" ON "medicalrecord"."intake_output"("mar_entry_id") WHERE "deleted_at" IS NULL;

CREATE TABLE "medicalrecord"."pengesahan_pantau" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "tanggal" TEXT NOT NULL,
    "perubahan_at" TIMESTAMPTZ(3) NOT NULL,
    "ruangan_nama" TEXT NOT NULL,
    "dokter" TEXT NOT NULL,
    "dokter_pegawai_id" UUID NOT NULL,
    "author_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengesahan_pantau_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "pengesahan_pantau_tanggal_chk" CHECK ("tanggal" ~ '^\d{4}-\d{2}-\d{2}$')
);

CREATE UNIQUE INDEX "pengesahan_pantau_kunjungan_id_tanggal_perubahan_at_key"
    ON "medicalrecord"."pengesahan_pantau"("kunjungan_id", "tanggal", "perubahan_at");

ALTER TABLE "medicalrecord"."pengesahan_pantau"
    ADD CONSTRAINT "pengesahan_pantau_kunjungan_id_fkey" FOREIGN KEY ("kunjungan_id")
    REFERENCES "encounter"."kunjungan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION "medicalrecord"."pengesahan_pantau_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'medicalrecord.pengesahan_pantau hanya bisa ditambah: % ditolak', TG_OP;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "pengesahan_pantau_append_only_row"
    BEFORE UPDATE OR DELETE ON "medicalrecord"."pengesahan_pantau"
    FOR EACH ROW EXECUTE FUNCTION "medicalrecord"."pengesahan_pantau_append_only"();

CREATE TRIGGER "pengesahan_pantau_append_only_truncate"
    BEFORE TRUNCATE ON "medicalrecord"."pengesahan_pantau"
    FOR EACH STATEMENT EXECUTE FUNCTION "medicalrecord"."pengesahan_pantau_append_only"();
