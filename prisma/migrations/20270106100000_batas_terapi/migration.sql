CREATE TABLE "medicalrecord"."batas_terapi" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "aksi" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "menggantikan_id" UUID,
    "dasar" TEXT,
    "alasan" TEXT,
    "wali_nama" TEXT,
    "wali_hubungan" TEXT,
    "wali_kontak" TEXT,
    "informasi" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "perawatan" TEXT,
    "terapi" JSONB NOT NULL DEFAULT '{}',
    "tim" JSONB NOT NULL DEFAULT '[]',
    "konsultan" JSONB NOT NULL DEFAULT '[]',
    "konsultasi_pada" DATE,
    "nomor_sk" TEXT,
    "saksi" TEXT,
    "saksi_pegawai_id" UUID,
    "saksi_bukti" UUID,
    "catatan" TEXT,
    "ruangan_nama" TEXT,
    "dokter" TEXT,
    "dokter_pegawai_id" UUID,
    "petugas" TEXT NOT NULL,
    "author_user_id" UUID,
    "author_pegawai_id" UUID,
    "isian_lama" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batas_terapi_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "batas_terapi_aksi_chk" CHECK ("aksi" IN ('Tetapkan', 'Tinjau', 'Cabut', 'Lama')),
    CONSTRAINT "batas_terapi_status_chk" CHECK ("status" IN ('Penuh', 'TanpaRjp', 'Kenyamanan')),
    CONSTRAINT "batas_terapi_cabut_chk" CHECK ("aksi" <> 'Cabut' OR ("status" = 'Penuh' AND "alasan" IS NOT NULL AND "menggantikan_id" IS NOT NULL)),
    CONSTRAINT "batas_terapi_dokter_chk" CHECK ("aksi" NOT IN ('Tetapkan', 'Tinjau') OR ("dokter" IS NOT NULL AND "dokter_pegawai_id" IS NOT NULL)),
    CONSTRAINT "batas_terapi_isi_chk" CHECK (
        "aksi" = 'Lama'
        OR "status" = 'Penuh'
        OR ("dasar" IS NOT NULL AND "alasan" IS NOT NULL AND "saksi" IS NOT NULL AND "saksi_pegawai_id" IS NOT NULL)
    ),
    CONSTRAINT "batas_terapi_terapi_chk" CHECK ("terapi" = '{}'::jsonb OR ("status" <> 'Penuh' AND "nomor_sk" IS NOT NULL))
);

CREATE INDEX "batas_terapi_kunjungan_id_created_at_idx" ON "medicalrecord"."batas_terapi"("kunjungan_id", "created_at");
CREATE UNIQUE INDEX "batas_terapi_menggantikan_id_key" ON "medicalrecord"."batas_terapi"("menggantikan_id");
CREATE UNIQUE INDEX "batas_terapi_saksi_bukti_key" ON "medicalrecord"."batas_terapi"("saksi_bukti");

ALTER TABLE "medicalrecord"."batas_terapi"
    ADD CONSTRAINT "batas_terapi_kunjungan_id_fkey" FOREIGN KEY ("kunjungan_id")
    REFERENCES "encounter"."kunjungan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "medicalrecord"."batas_terapi" (
    "id", "kunjungan_id", "aksi", "status", "alasan", "wali_nama", "wali_hubungan", "wali_kontak",
    "petugas", "author_user_id", "author_pegawai_id", "isian_lama", "created_at"
)
SELECT
    e."id", e."kunjungan_id", 'Lama',
    CASE e."code_status" WHEN 'full_code' THEN 'Penuh' WHEN 'comfort_only' THEN 'Kenyamanan' ELSE 'TanpaRjp' END,
    e."alasan_kode", e."nama_wali", e."hubungan_wali", e."kontak_wali",
    e."petugas", e."author_user_id", e."author_pegawai_id",
    jsonb_strip_nulls(to_jsonb(e) - ARRAY['id', 'kunjungan_id', 'version', 'petugas', 'author_user_id', 'author_pegawai_id', 'created_at']),
    e."created_at"
FROM "medicalrecord"."asesmen_edukasi_eol" e;

CREATE FUNCTION "medicalrecord"."batas_terapi_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'medicalrecord.batas_terapi hanya bisa ditambah: % ditolak', TG_OP;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "batas_terapi_append_only_row"
    BEFORE UPDATE OR DELETE ON "medicalrecord"."batas_terapi"
    FOR EACH ROW EXECUTE FUNCTION "medicalrecord"."batas_terapi_append_only"();

CREATE TRIGGER "batas_terapi_append_only_truncate"
    BEFORE TRUNCATE ON "medicalrecord"."batas_terapi"
    FOR EACH STATEMENT EXECUTE FUNCTION "medicalrecord"."batas_terapi_append_only"();

CREATE TABLE "medicalrecord"."pertemuan_keluarga" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "waktu" TIMESTAMPTZ(3) NOT NULL,
    "peserta" TEXT NOT NULL,
    "informasi" TEXT NOT NULL,
    "pertanyaan" TEXT,
    "keputusan" TEXT,
    "berikutnya_at" TIMESTAMPTZ(3),
    "oleh" TEXT NOT NULL,
    "author_user_id" UUID,
    "author_pegawai_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),
    "alasan_hapus" TEXT,

    CONSTRAINT "pertemuan_keluarga_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "pertemuan_keluarga_berikutnya_chk" CHECK ("berikutnya_at" IS NULL OR "berikutnya_at" > "waktu"),
    CONSTRAINT "pertemuan_keluarga_hapus_chk" CHECK (("deleted_at" IS NULL) = ("alasan_hapus" IS NULL))
);

CREATE INDEX "pertemuan_keluarga_kunjungan_id_deleted_at_waktu_idx" ON "medicalrecord"."pertemuan_keluarga"("kunjungan_id", "deleted_at", "waktu");

ALTER TABLE "medicalrecord"."pertemuan_keluarga"
    ADD CONSTRAINT "pertemuan_keluarga_kunjungan_id_fkey" FOREIGN KEY ("kunjungan_id")
    REFERENCES "encounter"."kunjungan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "medicalrecord"."pertemuan_keluarga" (
    "id", "kunjungan_id", "waktu", "peserta", "informasi", "keputusan", "oleh", "author_user_id", "author_pegawai_id",
    "created_at", "deleted_at", "alasan_hapus"
)
SELECT
    m."id", m."kunjungan_id",
    CASE
        WHEN m."tanggal" ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$'
        THEN ((left(m."tanggal", 7) || '-01')::date + (right(m."tanggal", 2)::int - 1) + time '12:00')::timestamptz
        ELSE m."created_at"
    END,
    m."peserta", m."topik", m."keputusan",
    COALESCE(p."nama_lengkap", 'Tidak tercatat'), m."author_user_id", m."author_pegawai_id",
    m."created_at", m."deleted_at",
    CASE WHEN m."deleted_at" IS NOT NULL THEN 'Dihapus lewat form lama' END
FROM "medicalrecord"."asesmen_edukasi_eol_meeting" m
LEFT JOIN "master"."pegawai" p ON p."id" = m."author_pegawai_id";

DROP TABLE "medicalrecord"."asesmen_edukasi_eol";
DROP TABLE "medicalrecord"."asesmen_edukasi_eol_meeting";

ALTER TABLE "medicalrecord"."serah_terima"
    ADD COLUMN "status_resusitasi" TEXT,
    ADD CONSTRAINT "serah_terima_status_resusitasi_chk" CHECK (
        "status_resusitasi" IS NULL OR "status_resusitasi" IN ('Penuh', 'TanpaRjp', 'Kenyamanan', 'BelumDitetapkan')
    );

ALTER TABLE "master"."rs_profil"
    ADD COLUMN "kebijakan_batas_terapi" JSONB;
