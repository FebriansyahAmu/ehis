-- Discharge Planning RI — format STARKES (KMK HK.01.07/MENKES/1596/2024): AKP 5 (perencanaan
-- pemulangan sejak awal, kriteria pemulangan, rencana & instruksi tertulis, tindak lanjut),
-- PP 1 butir m (perencanaan pemulangan bagian pengkajian awal), KE 3 (pengkajian kemampuan &
-- kemauan belajar), + input skor risiko rawat ulang LACE (van Walraven 2010).
-- Additive: kolom baru ber-default di medicalrecord.discharge_asesmen (append-only latest-wins).

ALTER TABLE "medicalrecord"."discharge_asesmen"
  ADD COLUMN "skrining" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "tujuan_pulang" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "transportasi" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "preferensi" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "layanan_lanjutan" TEXT[],
  ADD COLUMN "kesiapan_belajar" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "lace" JSONB NOT NULL DEFAULT '{}';
