ALTER TABLE "medicalrecord"."cppt"
    ADD COLUMN "verified_by_user_id" UUID;

CREATE TABLE "medicalrecord"."cppt_riwayat" (
    "id" UUID NOT NULL,
    "cppt_id" UUID NOT NULL,
    "versi" INTEGER NOT NULL,
    "isi" JSONB NOT NULL,
    "verified_by" TEXT,
    "verified_at" TIMESTAMPTZ(3),
    "diubah_oleh" UUID NOT NULL,
    "diubah_nama" TEXT NOT NULL,
    "diubah_pada" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "cppt_riwayat_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cppt_riwayat_cppt_id_fkey" FOREIGN KEY ("cppt_id") REFERENCES "medicalrecord"."cppt"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "cppt_riwayat_cppt_id_versi_key" ON "medicalrecord"."cppt_riwayat"("cppt_id", "versi");

CREATE OR REPLACE FUNCTION "medicalrecord"."cppt_riwayat_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'medicalrecord.cppt_riwayat bersifat append-only: % ditolak', TG_OP;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "cppt_riwayat_append_only_row"
    BEFORE UPDATE OR DELETE ON "medicalrecord"."cppt_riwayat"
    FOR EACH ROW EXECUTE FUNCTION "medicalrecord"."cppt_riwayat_append_only"();

CREATE TRIGGER "cppt_riwayat_append_only_truncate"
    BEFORE TRUNCATE ON "medicalrecord"."cppt_riwayat"
    FOR EACH STATEMENT EXECUTE FUNCTION "medicalrecord"."cppt_riwayat_append_only"();

ALTER TABLE "medicalrecord"."informed_consent"
    ADD COLUMN "dokter_pegawai_id" UUID,
    ADD COLUMN "pemberi_pegawai_id" UUID,
    ADD COLUMN "sidik_isi" TEXT;

ALTER TABLE "medicalrecord"."pemeriksaan_fisik"
    ADD COLUMN "dokter_pegawai_id" UUID;

CREATE TABLE "encounter"."kunci_proses" (
    "kunci" TEXT NOT NULL,
    "pemegang" UUID NOT NULL,
    "sampai" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "kunci_proses_pkey" PRIMARY KEY ("kunci")
);

INSERT INTO "auth"."role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id"
  FROM "auth"."roles" r
  JOIN "auth"."permissions" p ON p."kode" = 'clinical.cppt:update'
 WHERE r."key" = 'Apoteker'
ON CONFLICT DO NOTHING;
