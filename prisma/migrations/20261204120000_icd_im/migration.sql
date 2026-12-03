-- ICD IM (Indonesian Modification, Kemenkes — dasar koding iDRG) sebagai jenis tersendiri +
-- atribut berkas Kemenkes (CODE2 · validcode · accpdx · asterisk · im). Aditif & idempoten:
-- ADD VALUE tak dipakai di migrasi yang sama → aman dalam transaksi (PG12+); kolom baru
-- nullable (baris WHO lama tetap NULL = "tidak dibawa sumber").

ALTER TYPE "master"."IcdJenis" ADD VALUE IF NOT EXISTS 'ICD_10_IM';
ALTER TYPE "master"."IcdJenis" ADD VALUE IF NOT EXISTS 'ICD_9_IM';

ALTER TABLE "master"."icd_code"
  ADD COLUMN IF NOT EXISTS "kode2" TEXT,
  ADD COLUMN IF NOT EXISTS "valid_code" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "acc_pdx" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "asterisk" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "im" BOOLEAN;
