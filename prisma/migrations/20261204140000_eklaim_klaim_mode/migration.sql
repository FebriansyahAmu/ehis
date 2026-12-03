-- Mode konektor saat klaim dibuat (mock | dev | prod). Klaim hanya dikenal instance E-Klaim tempat ia dibuat:
-- klaim mode mock tidak ada di E-Klaim dev/prod → Service menolak memprosesnya bila mode konektor berbeda.

ALTER TABLE "eklaim"."klaim" ADD COLUMN "mode" TEXT;

-- Baris lama: mode panggilan E-Klaim pertama yang tercatat untuk klaim itu ("uji" = nama lama mode dev).
-- Tanpa jejak audit = mock (mode bawaan; instance dev baru tersambung 2026-12-04).
UPDATE "eklaim"."klaim" k
SET "mode" = COALESCE(
  (
    SELECT CASE a."mode" WHEN 'uji' THEN 'dev' ELSE a."mode" END
    FROM "eklaim"."audit_log" a
    WHERE a."klaim_id" = k."id"
    ORDER BY a."at" ASC
    LIMIT 1
  ),
  'mock'
);

ALTER TABLE "eklaim"."klaim" ALTER COLUMN "mode" SET NOT NULL;
ALTER TABLE "eklaim"."klaim" ADD CONSTRAINT "klaim_mode_chk" CHECK ("mode" IN ('mock', 'dev', 'prod'));
