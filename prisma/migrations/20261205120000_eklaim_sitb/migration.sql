-- Validasi No. Register SITB (C-A20 · sitb_validate/sitb_invalidate · EKL-FR-C5): klaim ber-diagnosa TB
-- (A15–A19) wajib tervalidasi sebelum final klaim (E2066). Kolom aditif, nullable — baris lama = belum divalidasi.

ALTER TABLE "eklaim"."klaim"
  ADD COLUMN "sitb_nomor" TEXT,
  ADD COLUMN "sitb_valid_at" TIMESTAMPTZ(3),
  ADD COLUMN "sitb_valid_by" TEXT;
