ALTER TABLE "antrean"."antrean" DROP CONSTRAINT "antrean_sumber_chk";
ALTER TABLE "antrean"."antrean" ADD CONSTRAINT "antrean_sumber_chk"
    CHECK ("sumber" IN ('Onsite', 'Loket', 'MJKN', 'Website'));
