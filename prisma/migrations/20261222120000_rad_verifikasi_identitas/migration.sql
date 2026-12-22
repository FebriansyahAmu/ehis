-- Verifikasi identitas pasien di Radiologi (SKP 1) — stamp SEKALI per order, sebelum pemeriksaan.
-- Dulu checklist hanya disimpan di memori browser. Laporan ekspertise baru boleh diterbitkan setelah
-- identitas diverifikasi (ditegakkan Service). Additive: kolom nullable, order lama tidak diubah.

ALTER TABLE "medicalrecord"."rad_order"
  ADD COLUMN "verifikasi_at" TIMESTAMPTZ(3),
  ADD COLUMN "verifikasi_oleh" TEXT,
  ADD COLUMN "verifikasi_oleh_pegawai_id" UUID,
  ADD COLUMN "verifikasi_penanda" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Terverifikasi = waktu + nama petugas + minimal 2 penanda identitas.
ALTER TABLE "medicalrecord"."rad_order"
  ADD CONSTRAINT "rad_order_verifikasi_chk"
  CHECK ("verifikasi_at" IS NULL OR ("verifikasi_oleh" IS NOT NULL AND cardinality("verifikasi_penanda") >= 2));
