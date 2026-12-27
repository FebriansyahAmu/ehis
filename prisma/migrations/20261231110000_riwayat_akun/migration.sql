CREATE TABLE "auth"."riwayat_akun" (
    "id" UUID NOT NULL,
    "akun_id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "sebelum" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "sesudah" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "alasan" TEXT,
    "oleh_id" UUID NOT NULL,
    "oleh_nama" TEXT NOT NULL,
    "dicatat_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "riwayat_akun_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "riwayat_akun_akun_id_fkey" FOREIGN KEY ("akun_id") REFERENCES "auth"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "riwayat_akun_jenis_chk" CHECK ("jenis" IN ('dibuat', 'username', 'kata_sandi', 'peran', 'status', 'unit_kerja')),
    CONSTRAINT "riwayat_akun_kata_sandi_chk" CHECK ("jenis" <> 'kata_sandi' OR (cardinality("sebelum") = 0 AND cardinality("sesudah") = 0))
);

CREATE INDEX "riwayat_akun_akun_id_dicatat_at_id_idx" ON "auth"."riwayat_akun"("akun_id", "dicatat_at" DESC, "id" DESC);

CREATE FUNCTION "auth"."riwayat_akun_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'auth.riwayat_akun bersifat append-only: % ditolak', TG_OP;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "riwayat_akun_append_only_row"
    BEFORE UPDATE OR DELETE ON "auth"."riwayat_akun"
    FOR EACH ROW EXECUTE FUNCTION "auth"."riwayat_akun_append_only"();

CREATE TRIGGER "riwayat_akun_append_only_truncate"
    BEFORE TRUNCATE ON "auth"."riwayat_akun"
    FOR EACH STATEMENT EXECUTE FUNCTION "auth"."riwayat_akun_append_only"();
