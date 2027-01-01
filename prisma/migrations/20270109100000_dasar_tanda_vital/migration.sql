ALTER TABLE "medicalrecord"."observation"
    ALTER COLUMN "td_sistolik" DROP NOT NULL,
    ALTER COLUMN "td_diastolik" DROP NOT NULL,
    ALTER COLUMN "nadi" DROP NOT NULL,
    ALTER COLUMN "respirasi" DROP NOT NULL,
    ALTER COLUMN "suhu" DROP NOT NULL,
    ALTER COLUMN "spo2" DROP NOT NULL,
    ALTER COLUMN "gcs_eye" DROP NOT NULL,
    ALTER COLUMN "gcs_verbal" DROP NOT NULL,
    ALTER COLUMN "gcs_motor" DROP NOT NULL,
    ALTER COLUMN "skala_nyeri" DROP NOT NULL,
    ALTER COLUMN "status_kesadaran" DROP NOT NULL,
    ADD COLUMN "tidak_dinilai" JSONB NOT NULL DEFAULT '{}',
    ADD COLUMN "mengoreksi_id" UUID,
    ADD COLUMN "ditarik_at" TIMESTAMPTZ(3),
    ADD COLUMN "ditarik_oleh" TEXT,
    ADD COLUMN "ditarik_user_id" UUID,
    ADD COLUMN "alasan_tarik" TEXT;

ALTER TABLE "medicalrecord"."observation"
    ADD CONSTRAINT "observation_isi_chk" CHECK (
        num_nonnulls(
            "td_sistolik", "nadi", "respirasi", "suhu", "spo2", "gcs_eye", "gcs_verbal", "gcs_motor", "skala_nyeri",
            "status_kesadaran", "berat_badan", "tinggi_badan"
        ) > 0
        OR "tidak_dinilai" <> '{}'::jsonb
    ),
    ADD CONSTRAINT "observation_td_chk" CHECK ("td_diastolik" IS NULL OR "td_sistolik" IS NOT NULL),
    ADD CONSTRAINT "observation_tidak_dinilai_chk" CHECK (jsonb_typeof("tidak_dinilai") = 'object'),
    ADD CONSTRAINT "observation_tarik_chk" CHECK (
        ("ditarik_at" IS NULL AND "ditarik_oleh" IS NULL AND "ditarik_user_id" IS NULL AND "alasan_tarik" IS NULL)
        OR ("ditarik_at" IS NOT NULL AND "ditarik_oleh" IS NOT NULL AND "alasan_tarik" IS NOT NULL)
    ),
    ADD CONSTRAINT "observation_mengoreksi_id_fkey" FOREIGN KEY ("mengoreksi_id")
        REFERENCES "medicalrecord"."observation"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

CREATE UNIQUE INDEX "observation_mengoreksi_id_key" ON "medicalrecord"."observation"("mengoreksi_id");

CREATE FUNCTION "medicalrecord"."observation_hanya_tarik"() RETURNS trigger AS $$
DECLARE
  cap CONSTANT TEXT[] := ARRAY['ditarik_at', 'ditarik_oleh', 'ditarik_user_id', 'alasan_tarik'];
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."ditarik_at" IS NULL AND NEW."ditarik_at" IS NOT NULL AND to_jsonb(NEW) - cap = to_jsonb(OLD) - cap THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'medicalrecord.observation hanya bisa ditambah atau ditarik: % ditolak', TG_OP;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "observation_hanya_tarik_row"
    BEFORE UPDATE OR DELETE ON "medicalrecord"."observation"
    FOR EACH ROW EXECUTE FUNCTION "medicalrecord"."observation_hanya_tarik"();
