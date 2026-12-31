CREATE TABLE "master"."kriteria_intensif" (
    "id" UUID NOT NULL,
    "jenis_ruangan" TEXT NOT NULL,
    "versi" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'Draf',
    "masuk" JSONB NOT NULL DEFAULT '[]',
    "keluar" JSONB NOT NULL DEFAULT '[]',
    "nomor_sk" TEXT,
    "tanggal_sk" DATE,
    "penyusun" TEXT,
    "dibuat_oleh" TEXT NOT NULL,
    "diubah_oleh" TEXT NOT NULL,
    "berlaku_at" TIMESTAMPTZ(3),
    "berlaku_oleh" TEXT,
    "digantikan_at" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "kriteria_intensif_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kriteria_intensif_jenis_chk" CHECK ("jenis_ruangan" IN ('ICU', 'HCU', 'ICCU', 'NICU', 'PICU', 'Intensif_Lain')),
    CONSTRAINT "kriteria_intensif_status_chk" CHECK ("status" IN ('Draf', 'Berlaku', 'Digantikan')),
    CONSTRAINT "kriteria_intensif_versi_chk" CHECK (("status" = 'Draf') = ("versi" IS NULL)),
    CONSTRAINT "kriteria_intensif_sk_chk" CHECK (
        "status" = 'Draf'
        OR ("nomor_sk" IS NOT NULL AND "tanggal_sk" IS NOT NULL AND "penyusun" IS NOT NULL
            AND "berlaku_at" IS NOT NULL AND "berlaku_oleh" IS NOT NULL AND "deleted_at" IS NULL)
    )
);

CREATE UNIQUE INDEX "kriteria_intensif_jenis_ruangan_versi_key" ON "master"."kriteria_intensif"("jenis_ruangan", "versi");
CREATE UNIQUE INDEX "kriteria_intensif_satu_draf_key" ON "master"."kriteria_intensif"("jenis_ruangan") WHERE "status" = 'Draf' AND "deleted_at" IS NULL;
CREATE UNIQUE INDEX "kriteria_intensif_satu_berlaku_key" ON "master"."kriteria_intensif"("jenis_ruangan") WHERE "status" = 'Berlaku';

CREATE FUNCTION "master"."kriteria_intensif_beku"() RETURNS trigger AS $$
BEGIN
  IF OLD.status = 'Draf' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Kriteria intensif yang pernah berlaku tidak bisa dihapus';
  END IF;
  IF NEW.status = 'Draf'
     OR (NEW.jenis_ruangan, NEW.versi, NEW.masuk, NEW.keluar, NEW.nomor_sk, NEW.tanggal_sk, NEW.penyusun, NEW.berlaku_at, NEW.berlaku_oleh)
        IS DISTINCT FROM
        (OLD.jenis_ruangan, OLD.versi, OLD.masuk, OLD.keluar, OLD.nomor_sk, OLD.tanggal_sk, OLD.penyusun, OLD.berlaku_at, OLD.berlaku_oleh) THEN
    RAISE EXCEPTION 'Kriteria intensif yang pernah berlaku tidak bisa diubah';
  END IF;
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "kriteria_intensif_beku_row"
    BEFORE UPDATE OR DELETE ON "master"."kriteria_intensif"
    FOR EACH ROW EXECUTE FUNCTION "master"."kriteria_intensif_beku"();

CREATE TABLE "medicalrecord"."penilaian_intensif" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "arah" TEXT NOT NULL,
    "jenis_ruangan" TEXT NOT NULL,
    "ruangan_id" UUID NOT NULL,
    "ruangan_nama" TEXT NOT NULL,
    "kriteria_id" UUID NOT NULL,
    "kriteria_versi" INTEGER,
    "nomor_sk" TEXT,
    "butir" JSONB NOT NULL,
    "memenuhi" BOOLEAN NOT NULL,
    "prioritas" INTEGER,
    "alasan" TEXT,
    "penilai" TEXT NOT NULL,
    "author_user_id" UUID,
    "author_pegawai_id" UUID,
    "dokter" TEXT NOT NULL,
    "dokter_pegawai_id" UUID NOT NULL,
    "disetujui_at" TIMESTAMPTZ(3),
    "disetujui_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "penilaian_intensif_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "penilaian_intensif_arah_chk" CHECK ("arah" IN ('Masuk', 'Keluar')),
    CONSTRAINT "penilaian_intensif_prioritas_chk" CHECK (
        ("arah" = 'Masuk' AND "memenuhi") = ("prioritas" IS NOT NULL)
        AND ("prioritas" IS NULL OR "prioritas" BETWEEN 1 AND 3)
    )
);

CREATE INDEX "penilaian_intensif_kunjungan_id_arah_created_at_idx" ON "medicalrecord"."penilaian_intensif"("kunjungan_id", "arah", "created_at");

ALTER TABLE "medicalrecord"."penilaian_intensif"
    ADD CONSTRAINT "penilaian_intensif_kunjungan_id_fkey" FOREIGN KEY ("kunjungan_id")
    REFERENCES "encounter"."kunjungan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE FUNCTION "medicalrecord"."penilaian_intensif_beku"() RETURNS trigger AS $$
BEGIN
  IF OLD.disetujui_at IS NOT NULL
     OR NEW.disetujui_at IS NULL
     OR (to_jsonb(NEW) - 'disetujui_at' - 'disetujui_user_id') IS DISTINCT FROM (to_jsonb(OLD) - 'disetujui_at' - 'disetujui_user_id') THEN
    RAISE EXCEPTION 'Penilaian intensif yang tersimpan hanya bisa dikonfirmasi satu kali';
  END IF;
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "penilaian_intensif_beku_row"
    BEFORE UPDATE ON "medicalrecord"."penilaian_intensif"
    FOR EACH ROW EXECUTE FUNCTION "medicalrecord"."penilaian_intensif_beku"();
