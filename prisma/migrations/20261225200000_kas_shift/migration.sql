DO $$
DECLARE
  ganda TEXT;
BEGIN
  SELECT string_agg(s.counter || ' (' || s.kasir_nama || ')', ', ' ORDER BY s.counter) INTO ganda
  FROM (
    SELECT counter, kasir_nama, author_user_id,
      count(*) OVER (PARTITION BY author_user_id) AS per_akun,
      count(*) OVER (PARTITION BY counter) AS per_counter
    FROM "billing"."shift"
    WHERE "status" = 'Open'
  ) s
  WHERE s.per_counter > 1 OR (s.author_user_id IS NOT NULL AND s.per_akun > 1);

  IF ganda IS NOT NULL THEN
    RAISE EXCEPTION 'Masih ada shift kasir ganda yang terbuka: %. Tutup dulu lewat halaman Kasir, lalu jalankan migrasi ini lagi', ganda;
  END IF;
END $$;

CREATE UNIQUE INDEX "shift_buka_pemilik_key" ON "billing"."shift" ("author_user_id") WHERE "status" = 'Open';

CREATE UNIQUE INDEX "shift_buka_counter_key" ON "billing"."shift" ("counter") WHERE "status" = 'Open';

ALTER TABLE "billing"."shift" ADD COLUMN "total_refund_tunai" INTEGER NOT NULL DEFAULT 0;

UPDATE "billing"."shift" SET "total_refund_tunai" = "total_refund" WHERE "status" = 'Closed';
