-- SEP rawat inap: tanggal pulang kini dikirim OTOMATIS ke V-Claim (SEP/2.0/updtglplg) saat kunjungan
-- RI diselesaikan (kunjunganService.transition complete). Kolom ini menyimpan pesan galat kiriman
-- terakhir agar sub-menu Surat Kontrol bisa menampilkan alasannya; null = terkirim / belum dicoba.
-- Additif, nullable.
ALTER TABLE "bpjs"."sep"
  ADD COLUMN IF NOT EXISTS "tgl_pulang_galat" TEXT;
