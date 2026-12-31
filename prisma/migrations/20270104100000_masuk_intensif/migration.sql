ALTER TABLE "medicalrecord"."penilaian_intensif"
    ADD COLUMN "jawaban" TEXT,
    ADD COLUMN "mutasi_id" UUID,
    ADD COLUMN "darurat" BOOLEAN NOT NULL DEFAULT false,
    ALTER COLUMN "kriteria_id" DROP NOT NULL,
    ALTER COLUMN "memenuhi" DROP NOT NULL,
    DROP CONSTRAINT "penilaian_intensif_prioritas_chk";

ALTER TABLE "medicalrecord"."penilaian_intensif"
    ADD CONSTRAINT "penilaian_intensif_prioritas_chk" CHECK (
        ("arah" = 'Masuk' AND "memenuhi" IS TRUE) = ("prioritas" IS NOT NULL)
        AND ("prioritas" IS NULL OR "prioritas" BETWEEN 1 AND 3)
    ),
    ADD CONSTRAINT "penilaian_intensif_butir_chk" CHECK ("kriteria_id" IS NOT NULL OR "butir" = '[]'::jsonb),
    ADD CONSTRAINT "penilaian_intensif_jawaban_chk" CHECK (
        CASE
            WHEN "jawaban" IS NULL THEN
                "mutasi_id" IS NULL AND NOT "darurat" AND "kriteria_id" IS NOT NULL AND "memenuhi" IS NOT NULL
            WHEN "arah" <> 'Masuk' THEN false
            WHEN "jawaban" = 'Terima' THEN
                "memenuhi" IS NOT FALSE
                AND ("kriteria_id" IS NOT NULL) = ("memenuhi" IS NOT NULL)
                AND NOT ("darurat" AND "kriteria_id" IS NOT NULL)
            WHEN "jawaban" IN ('Tunda', 'Tolak') THEN
                "memenuhi" IS NULL AND NOT "darurat" AND "alasan" IS NOT NULL
            ELSE false
        END
    );
