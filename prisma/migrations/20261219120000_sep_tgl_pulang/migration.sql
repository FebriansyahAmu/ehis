-- SEP rawat inap: tanggal pulang yang dikirim ke V-Claim (SEP/2.0/updtglplg).
-- Additif, nullable — baris lama tidak berubah. Surat kontrol pasca ranap digerbangkan pada kolom ini.
ALTER TABLE "bpjs"."sep"
  ADD COLUMN IF NOT EXISTS "tgl_pulang"         DATE,
  ADD COLUMN IF NOT EXISTS "status_pulang"      TEXT,
  ADD COLUMN IF NOT EXISTS "no_surat_meninggal" TEXT,
  ADD COLUMN IF NOT EXISTS "tgl_meninggal"      DATE,
  ADD COLUMN IF NOT EXISTS "no_lp_manual"       TEXT,
  ADD COLUMN IF NOT EXISTS "tgl_pulang_at"      TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "tgl_pulang_oleh"    TEXT;
