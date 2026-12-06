-- Periode klaim (bulan layanan, C-A24 · EKL-FR-B1 "saring periode"): acuan periode disimpan di klaim agar daftar
-- per bulan disaring di server (bukan dari N klaim terakhir di browser) dan sama dengan dasar send_claim per
-- rentang tgl_pulang (date_type=1, C-M22). Kolom aditif, nullable.

ALTER TABLE "eklaim"."klaim" ADD COLUMN "periode_at" TIMESTAMPTZ(3);

-- Isi baris lama dengan aturan yang sama dengan Service (episodeService.pulangDari/masukDari):
-- disposisi terbaru kunjungan utama → selesai_at kunjungan utama → masuk paling awal anggota episode.
UPDATE "eklaim"."klaim" k
SET "periode_at" = COALESCE(
  (
    SELECT d."waktu_keluar"
    FROM "medicalrecord"."disposisi" d
    WHERE d."kunjungan_id" = k."kunjungan_utama_id" AND d."deleted_at" IS NULL
    ORDER BY d."waktu_keluar" DESC
    LIMIT 1
  ),
  (SELECT kj."selesai_at" FROM "encounter"."kunjungan" kj WHERE kj."id" = k."kunjungan_utama_id"),
  (
    SELECT MIN(kj."waktu_kunjungan")
    FROM "eklaim"."klaim_kunjungan" a
    JOIN "encounter"."kunjungan" kj ON kj."id" = a."kunjungan_id"
    WHERE a."klaim_id" = k."id" AND a."deleted_at" IS NULL
  ),
  k."created_at"
)
WHERE k."periode_at" IS NULL;

CREATE INDEX "klaim_periode_at_idx" ON "eklaim"."klaim" ("periode_at");
