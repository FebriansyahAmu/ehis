ALTER TABLE "medicalrecord"."observation" ADD COLUMN "map_arteri" INTEGER;

CREATE TABLE "medicalrecord"."pantau_intensif" (
    "observasi_id" UUID NOT NULL,
    "irama" TEXT,
    "cvp" INTEGER,
    "etco2" INTEGER,
    "fio2" INTEGER,
    "fio2_perkiraan" BOOLEAN NOT NULL DEFAULT false,
    "pupil_kanan" INTEGER,
    "reaksi_kanan" TEXT,
    "pupil_kiri" INTEGER,
    "reaksi_kiri" TEXT,
    "rass" INTEGER,
    "cpot_wajah" INTEGER,
    "cpot_gerakan" INTEGER,
    "cpot_otot" INTEGER,
    "cpot_ventilasi" INTEGER,
    "cam_berubah" BOOLEAN,
    "cam_perhatian" BOOLEAN,
    "cam_pikiran" BOOLEAN,
    "tidak_dinilai" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "pantau_intensif_pkey" PRIMARY KEY ("observasi_id"),
    CONSTRAINT "pantau_intensif_fio2_chk" CHECK ("fio2" BETWEEN 21 AND 100 AND ("fio2" IS NOT NULL OR NOT "fio2_perkiraan")),
    CONSTRAINT "pantau_intensif_pupil_kanan_chk" CHECK ("pupil_kanan" IS NULL OR ("pupil_kanan" BETWEEN 1 AND 9 AND "reaksi_kanan" IS NOT NULL)),
    CONSTRAINT "pantau_intensif_pupil_kiri_chk" CHECK ("pupil_kiri" IS NULL OR ("pupil_kiri" BETWEEN 1 AND 9 AND "reaksi_kiri" IS NOT NULL)),
    CONSTRAINT "pantau_intensif_rass_chk" CHECK ("rass" BETWEEN -5 AND 4),
    CONSTRAINT "pantau_intensif_cpot_chk" CHECK (
        num_nonnulls("cpot_wajah", "cpot_gerakan", "cpot_otot", "cpot_ventilasi") IN (0, 4)
        AND COALESCE("cpot_wajah" BETWEEN 0 AND 2 AND "cpot_gerakan" BETWEEN 0 AND 2 AND "cpot_otot" BETWEEN 0 AND 2 AND "cpot_ventilasi" BETWEEN 0 AND 2, true)
    ),
    CONSTRAINT "pantau_intensif_cam_chk" CHECK (
        ("cam_berubah" IS NOT NULL AND COALESCE("rass" >= -3, false)) OR num_nonnulls("cam_berubah", "cam_perhatian", "cam_pikiran") = 0
    ),
    CONSTRAINT "pantau_intensif_tidak_dinilai_chk" CHECK (jsonb_typeof("tidak_dinilai") = 'object')
);

ALTER TABLE "medicalrecord"."pantau_intensif"
    ADD CONSTRAINT "pantau_intensif_observasi_id_fkey" FOREIGN KEY ("observasi_id")
    REFERENCES "medicalrecord"."observation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION "medicalrecord"."pantau_intensif_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'medicalrecord.pantau_intensif hanya bisa ditambah: % ditolak', TG_OP;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "pantau_intensif_append_only_row"
    BEFORE UPDATE OR DELETE ON "medicalrecord"."pantau_intensif"
    FOR EACH ROW EXECUTE FUNCTION "medicalrecord"."pantau_intensif_append_only"();
