ALTER TABLE "antrean"."task" ADD COLUMN "antre_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "antrean"."task" SET "antre_at" = "created_at";
