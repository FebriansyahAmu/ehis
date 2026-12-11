-- Pemeriksaan penunjang terstruktur: isian per jenis (EKG/Spirometri/EEG/EMG/Audiometri/Ekokardiografi/
-- Treadmill) + kategori kesan. Aditif & nullable — entri lama (teks bebas) tetap sah.
ALTER TABLE "medicalrecord"."pemeriksaan_penunjang"
  ADD COLUMN IF NOT EXISTS "data" JSONB,
  ADD COLUMN IF NOT EXISTS "kategori" TEXT;
