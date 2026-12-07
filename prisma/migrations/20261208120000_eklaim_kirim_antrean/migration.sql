-- EG-33 — antrean kirim klaim E-Klaim (send_claim_individual) di luar permintaan pengguna.
-- Satu entri AKTIF (menunggu | diproses) per klaim: kirim ganda dari dua koder / dua tab ditolak database.
-- Kolom klaim.kirim_status tetap TEXT (nilai baru "ditahan" divalidasi Service).

CREATE TABLE "eklaim"."kirim_antrean" (
    "id" UUID NOT NULL,
    "klaim_id" UUID NOT NULL,
    "asal" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'menunggu',
    "percobaan" INTEGER NOT NULL DEFAULT 0,
    "perlu_cek" BOOLEAN NOT NULL DEFAULT false,
    "jadwal_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mulai_at" TIMESTAMPTZ(3),
    "selesai_at" TIMESTAMPTZ(3),
    "galat" JSONB,
    "keterangan" TEXT,
    "diminta_oleh" TEXT NOT NULL,
    "diminta_oleh_user_id" UUID,
    "dibatalkan_oleh" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "kirim_antrean_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kirim_antrean_asal_chk" CHECK ("asal" IN ('individual', 'kolektif')),
    CONSTRAINT "kirim_antrean_status_chk" CHECK ("status" IN ('menunggu', 'diproses', 'berhasil', 'ditahan', 'gagal', 'dibatalkan')),
    CONSTRAINT "kirim_antrean_percobaan_chk" CHECK ("percobaan" >= 0)
);

CREATE INDEX "kirim_antrean_status_jadwal_at_idx" ON "eklaim"."kirim_antrean" ("status", "jadwal_at");
CREATE INDEX "kirim_antrean_klaim_id_created_at_idx" ON "eklaim"."kirim_antrean" ("klaim_id", "created_at");
CREATE UNIQUE INDEX "kirim_antrean_aktif_uniq" ON "eklaim"."kirim_antrean" ("klaim_id")
    WHERE "status" IN ('menunggu', 'diproses');

ALTER TABLE "eklaim"."kirim_antrean" ADD CONSTRAINT "kirim_antrean_klaim_id_fkey"
    FOREIGN KEY ("klaim_id") REFERENCES "eklaim"."klaim"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Klaim lama berlabel "antre" tanpa proses yang mengulanginya (sebelum EG-33) → masuk antrean sekali,
-- dicek dulu ke E-Klaim (perlu_cek) karena jawaban kirimnya mungkin hilang.
INSERT INTO "eklaim"."kirim_antrean" ("id", "klaim_id", "asal", "status", "perlu_cek", "jadwal_at", "keterangan", "diminta_oleh", "updated_at")
SELECT gen_random_uuid(), k."id", 'individual', 'menunggu', true, CURRENT_TIMESTAMP,
       'Dipindahkan dari status antre lama (sebelum antrean kirim)', 'Migrasi antrean kirim', CURRENT_TIMESTAMP
FROM "eklaim"."klaim" k
WHERE k."kirim_status" = 'antre' AND k."deleted_at" IS NULL AND k."tahap" IN ('Final', 'Terkirim');
