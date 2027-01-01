ALTER TABLE "auth"."akses_rekam_medis"
  DROP CONSTRAINT "akses_rekam_medis_outcome_chk",
  ADD CONSTRAINT "akses_rekam_medis_outcome_chk" CHECK ("outcome" IN ('allowed', 'denied', 'luar_area', 'susulan', 'darurat'));

ALTER TABLE "auth"."riwayat_akun"
  DROP CONSTRAINT "riwayat_akun_jenis_chk",
  ADD CONSTRAINT "riwayat_akun_jenis_chk" CHECK ("jenis" IN ('dibuat', 'username', 'kata_sandi', 'peran', 'status', 'unit_kerja', 'penugasan'));

CREATE TABLE "auth"."akses_darurat" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "pegawai_id" UUID NOT NULL,
    "pegawai_nama" TEXT NOT NULL,
    "patient_id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "area" TEXT NOT NULL,
    "sebab" TEXT NOT NULL,
    "keterangan" TEXT,
    "mulai_at" TIMESTAMPTZ(3) NOT NULL,
    "berakhir_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "akses_darurat_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "akses_darurat_sebab_chk" CHECK ("sebab" IN ('kondisi_gawat', 'diminta', 'menggantikan', 'lainnya')),
    CONSTRAINT "akses_darurat_keterangan_chk" CHECK ("sebab" <> 'lainnya' OR char_length(btrim(coalesce("keterangan", ''))) > 0),
    CONSTRAINT "akses_darurat_waktu_chk" CHECK ("berakhir_at" > "mulai_at")
);

CREATE INDEX "akses_darurat_user_id_patient_id_berakhir_at_idx" ON "auth"."akses_darurat"("user_id", "patient_id", "berakhir_at" DESC);
CREATE INDEX "akses_darurat_mulai_at_id_idx" ON "auth"."akses_darurat"("mulai_at" DESC, "id" DESC);

CREATE TABLE "auth"."penegakan_akses" (
    "id" UUID NOT NULL,
    "mode" TEXT NOT NULL,
    "alasan" TEXT NOT NULL,
    "oleh_id" UUID NOT NULL,
    "oleh_nama" TEXT NOT NULL,
    "dicatat_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "penegakan_akses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "penegakan_akses_mode_chk" CHECK ("mode" IN ('catat', 'tegakkan'))
);

CREATE INDEX "penegakan_akses_dicatat_at_id_idx" ON "auth"."penegakan_akses"("dicatat_at" DESC, "id" DESC);

CREATE FUNCTION "auth"."hanya_bisa_ditambah"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '%.% hanya bisa ditambah: % ditolak', TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "akses_darurat_hanya_tambah_row"
    BEFORE UPDATE OR DELETE ON "auth"."akses_darurat"
    FOR EACH ROW EXECUTE FUNCTION "auth"."hanya_bisa_ditambah"();
CREATE TRIGGER "akses_darurat_hanya_tambah_truncate"
    BEFORE TRUNCATE ON "auth"."akses_darurat"
    FOR EACH STATEMENT EXECUTE FUNCTION "auth"."hanya_bisa_ditambah"();
CREATE TRIGGER "penegakan_akses_hanya_tambah_row"
    BEFORE UPDATE OR DELETE ON "auth"."penegakan_akses"
    FOR EACH ROW EXECUTE FUNCTION "auth"."hanya_bisa_ditambah"();
CREATE TRIGGER "penegakan_akses_hanya_tambah_truncate"
    BEFORE TRUNCATE ON "auth"."penegakan_akses"
    FOR EACH STATEMENT EXECUTE FUNCTION "auth"."hanya_bisa_ditambah"();

ALTER TABLE "medicalrecord"."konsultasi"
  ADD COLUMN "dituju_pegawai_id" UUID,
  ADD COLUMN "diterima_pegawai_id" UUID;

UPDATE "medicalrecord"."konsultasi"
   SET "diterima_pegawai_id" = "konsultan_pegawai_id"
 WHERE "konsultan_pegawai_id" IS NOT NULL
   AND "diterima_oleh" = "konsultan_nama";
