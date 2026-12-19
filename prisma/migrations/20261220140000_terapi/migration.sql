-- Rekam Medis — Terapi (tab IGD/RI/RJ): cairan infus · oksigen · transfusi darah.
-- terapi          = instruksi (dokter, atau TBAK perawat ber-nama dokter) — isi JSONB per jenis,
--                   tak pernah diubah; diakhiri sekali (Selesai/Dihentikan); hapus lunak beralasan.
-- terapi_catatan  = catatan pelaksanaan append-only (Mulai/Observasi/Ubah/Reaksi/Lepas), data JSONB.
-- Validasi isi per jenis di Zod (src/lib/schemas/terapi/terapi.ts). Gate clinical.tindakan.

-- CreateTable
CREATE TABLE "medicalrecord"."terapi" (
    "id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "instruksi" JSONB NOT NULL,
    "indikasi" TEXT NOT NULL,
    "sumber" TEXT NOT NULL DEFAULT 'Langsung',
    "dokter_instruksi" TEXT NOT NULL,
    "instruksi_at" TIMESTAMPTZ(3) NOT NULL,
    "ditulis_oleh" TEXT NOT NULL,
    "ditulis_by_user_id" UUID,
    "ditulis_by_pegawai_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'Aktif',
    "berakhir_at" TIMESTAMPTZ(3),
    "berakhir_oleh" TEXT,
    "alasan_berakhir" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "deleted_oleh" TEXT,
    "alasan_hapus" TEXT,

    CONSTRAINT "terapi_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "terapi_jenis_chk" CHECK ("jenis" IN ('Cairan', 'Oksigen', 'Transfusi')),
    CONSTRAINT "terapi_sumber_chk" CHECK ("sumber" IN ('Langsung', 'Lisan', 'Telepon')),
    CONSTRAINT "terapi_status_chk" CHECK ("status" IN ('Aktif', 'Selesai', 'Dihentikan')),
    CONSTRAINT "terapi_berakhir_chk" CHECK (("status" = 'Aktif') = ("berakhir_at" IS NULL)),
    CONSTRAINT "terapi_henti_chk" CHECK ("status" <> 'Dihentikan' OR length(trim(coalesce("alasan_berakhir", ''))) >= 5),
    CONSTRAINT "terapi_hapus_chk" CHECK ("deleted_at" IS NULL OR length(trim(coalesce("alasan_hapus", ''))) >= 5)
);

-- CreateTable
CREATE TABLE "medicalrecord"."terapi_catatan" (
    "id" UUID NOT NULL,
    "terapi_id" UUID NOT NULL,
    "kunjungan_id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "waktu" TIMESTAMPTZ(3) NOT NULL,
    "data" JSONB NOT NULL,
    "catatan" TEXT,
    "oleh" TEXT NOT NULL,
    "by_user_id" UUID,
    "by_pegawai_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),
    "deleted_oleh" TEXT,
    "alasan_hapus" TEXT,

    CONSTRAINT "terapi_catatan_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "terapi_catatan_jenis_chk" CHECK ("jenis" IN ('Mulai', 'Observasi', 'Ubah', 'Reaksi', 'Lepas')),
    CONSTRAINT "terapi_catatan_hapus_chk" CHECK ("deleted_at" IS NULL OR length(trim(coalesce("alasan_hapus", ''))) >= 5)
);

-- CreateIndex
CREATE INDEX "terapi_kunjungan_id_deleted_at_instruksi_at_idx" ON "medicalrecord"."terapi"("kunjungan_id", "deleted_at", "instruksi_at");
CREATE INDEX "terapi_catatan_terapi_id_deleted_at_waktu_idx" ON "medicalrecord"."terapi_catatan"("terapi_id", "deleted_at", "waktu");
CREATE INDEX "terapi_catatan_kunjungan_id_deleted_at_idx" ON "medicalrecord"."terapi_catatan"("kunjungan_id", "deleted_at");

-- AddForeignKey
ALTER TABLE "medicalrecord"."terapi"
    ADD CONSTRAINT "terapi_kunjungan_id_fkey"
    FOREIGN KEY ("kunjungan_id") REFERENCES "encounter"."kunjungan"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "medicalrecord"."terapi_catatan"
    ADD CONSTRAINT "terapi_catatan_terapi_id_fkey"
    FOREIGN KEY ("terapi_id") REFERENCES "medicalrecord"."terapi"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "medicalrecord"."terapi_catatan"
    ADD CONSTRAINT "terapi_catatan_kunjungan_id_fkey"
    FOREIGN KEY ("kunjungan_id") REFERENCES "encounter"."kunjungan"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
