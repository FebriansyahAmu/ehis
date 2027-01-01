ALTER TABLE "medicalrecord"."intake_output"
    ADD COLUMN "kiriman_id" UUID,
    ADD COLUMN "deleted_oleh" TEXT,
    ADD COLUMN "deleted_user_id" UUID,
    ADD COLUMN "alasan_hapus" TEXT;

ALTER TABLE "medicalrecord"."intake_output"
    ADD CONSTRAINT "intake_output_volume_chk" CHECK (
        "volume" > 0 OR ("volume" = 0 AND "tipe" = 'output' AND "kategori" IN ('Urine', 'Drainase'))
    ),
    ADD CONSTRAINT "intake_output_hapus_chk" CHECK (
        ("deleted_at" IS NULL AND num_nonnulls("deleted_oleh", "deleted_user_id", "alasan_hapus") = 0)
        OR ("deleted_at" IS NOT NULL AND "deleted_oleh" IS NOT NULL AND "alasan_hapus" IS NOT NULL)
    ) NOT VALID;

CREATE INDEX "intake_output_kiriman_id_idx" ON "medicalrecord"."intake_output"("kiriman_id");

CREATE FUNCTION "medicalrecord"."intake_output_hanya_batal"() RETURNS trigger AS $$
DECLARE
  cap CONSTANT TEXT[] := ARRAY['deleted_at', 'deleted_oleh', 'deleted_user_id', 'alasan_hapus'];
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."deleted_at" IS NULL AND NEW."deleted_at" IS NOT NULL AND to_jsonb(NEW) - cap = to_jsonb(OLD) - cap THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'medicalrecord.intake_output hanya bisa ditambah atau dibatalkan: % ditolak', TG_OP;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "intake_output_hanya_batal_row"
    BEFORE UPDATE OR DELETE ON "medicalrecord"."intake_output"
    FOR EACH ROW EXECUTE FUNCTION "medicalrecord"."intake_output_hanya_batal"();

ALTER TABLE "medicalrecord"."pantau_intensif"
    ADD COLUMN "vent_mode" TEXT,
    ADD COLUMN "vent_tidal" INTEGER,
    ADD COLUMN "vent_laju" INTEGER,
    ADD COLUMN "vent_tekanan" INTEGER,
    ADD COLUMN "vent_peep" INTEGER,
    ADD COLUMN "vent_puncak" INTEGER,
    ADD COLUMN "vent_plato" INTEGER;

ALTER TABLE "medicalrecord"."pantau_intensif"
    ADD CONSTRAINT "pantau_intensif_ventilator_chk" CHECK (
        "vent_mode" IS NOT NULL
        OR num_nonnulls("vent_tidal", "vent_laju", "vent_tekanan", "vent_peep", "vent_puncak", "vent_plato") = 0
    ),
    ADD CONSTRAINT "pantau_intensif_ventilator_batas_chk" CHECK (
        COALESCE("vent_tidal" BETWEEN 1 AND 2000, true)
        AND COALESCE("vent_laju" BETWEEN 1 AND 150, true)
        AND COALESCE("vent_tekanan" BETWEEN 0 AND 80, true)
        AND COALESCE("vent_peep" BETWEEN 0 AND 40, true)
        AND COALESCE("vent_puncak" BETWEEN 1 AND 100, true)
        AND COALESCE("vent_plato" BETWEEN 1 AND 80, true)
    );
