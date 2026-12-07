-- Kebijakan klaim (Konfigurasi E-Klaim): hari HCU ikut dihitung hari ICU (`icu_los`) dan akomodasi HCU masuk
-- `rawat_intensif`? Bawaan TIDAK — KMK 834/2010: HCU = unit step-down terpisah dari ICU (PRD Q-E14, EG-10).
ALTER TABLE "eklaim"."konfigurasi" ADD COLUMN "hcu_dihitung_icu" BOOLEAN NOT NULL DEFAULT false;

-- Kategori `tarif_rs` akomodasi HCU kini ditentukan kebijakan di atas (tarifRs.kelasPeta), bukan baris peta.
-- Baris lama (HCU → rawat_intensif) dibuang agar peta tidak menyatakan hal yang tidak berlaku.
DELETE FROM "eklaim"."tarif_rs_peta" WHERE "jenis" = 'kelas_akomodasi' AND "nilai" = 'HCU';
