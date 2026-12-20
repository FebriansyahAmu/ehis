-- Triase PRA-PENDAFTARAN (IGD): perawat boleh mentriase pasien sebelum didaftarkan loket.
-- Baris triase tanpa kunjungan = subjek pasien master (pasien_id) atau nama saja (nama_pasien);
-- saat Daftar Kunjungan IGD, loket MENAUTKAN baris itu ke kunjungan baru (stamp sekali:
-- kunjungan_id + ditautkan_at/oleh) dan kunjungan.triase_level ikut level triase.
-- Additive: kolom nullable + CHECK subjek + indeks parsial daftar "belum tertaut" per hari.

ALTER TABLE "medicalrecord"."triase" ALTER COLUMN "kunjungan_id" DROP NOT NULL;

ALTER TABLE "medicalrecord"."triase"
  ADD COLUMN "pasien_id" UUID,
  ADD COLUMN "nama_pasien" TEXT,
  ADD COLUMN "ditautkan_at" TIMESTAMPTZ(3),
  ADD COLUMN "ditautkan_oleh" UUID;

-- Subjek wajib ada: kunjungan, atau (pra-pendaftaran) nama pasien snapshot.
ALTER TABLE "medicalrecord"."triase"
  ADD CONSTRAINT "triase_subjek_chk" CHECK ("kunjungan_id" IS NOT NULL OR "nama_pasien" IS NOT NULL);

CREATE INDEX "triase_belum_tertaut_idx"
  ON "medicalrecord"."triase" ("waktu_triase")
  WHERE "kunjungan_id" IS NULL;
