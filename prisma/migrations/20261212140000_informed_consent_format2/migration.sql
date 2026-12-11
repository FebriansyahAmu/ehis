-- Informed Consent format 2 (UU 17/2023 Ps. 293–294 + PMK 290/2008): butir pemberian informasi
-- terstruktur (diagnosis, dasar diagnosis, tindakan, indikasi, tata cara, tujuan, risiko, komplikasi,
-- prognosis, alternatif, risiko bila tidak dilakukan, biaya, lain-lain) + tanda "dipahami" per butir,
-- identitas pemberi persetujuan, penerjemah, TTD dokter & saksi. Additive — baris lama tetap terbaca
-- (kolom baru NULL = format lama). No. formulir kini diterbitkan server: IC-<YYMM>-<NNNN>.

-- AlterTable
ALTER TABLE "medicalrecord"."informed_consent"
    ADD COLUMN "informasi" JSONB,
    ADD COLUMN "penanda_detail" JSONB,
    ADD COLUMN "pemberi_informasi" TEXT,
    ADD COLUMN "penerjemah" JSONB,
    ADD COLUMN "ttd_lain" JSONB;

-- CreateTable
CREATE TABLE "medicalrecord"."informed_consent_counter" (
    "scope" TEXT NOT NULL,
    "seq" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "informed_consent_counter_pkey" PRIMARY KEY ("scope")
);
