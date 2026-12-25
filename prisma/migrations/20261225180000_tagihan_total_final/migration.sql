ALTER TABLE "billing"."invoice" ADD COLUMN "total_final" INTEGER;

WITH "rincian" AS (
  SELECT t."invoice_id",
         SUM(CASE WHEN a."jenis" = 'void' THEN 0
                  ELSE GREATEST(0, t."qty" * t."harga_satuan" - COALESCE(a."reduksi", 0)) END) AS "subtotal"
    FROM "billing"."invoice_item" t
    LEFT JOIN "billing"."item_adjustment" a ON a."invoice_id" = t."invoice_id" AND a."source_ref" = t."source_ref"
   GROUP BY t."invoice_id"
), "bersih" AS (
  SELECT i."id", i."ppn_pct", i."materai",
         GREATEST(0, COALESCE(r."subtotal", 0) - i."diskon_invoice") AS "sesudah_diskon"
    FROM "billing"."invoice" i
    LEFT JOIN "rincian" r ON r."invoice_id" = i."id"
   WHERE i."status" = 'Final'
)
UPDATE "billing"."invoice" i
   SET "total_final" = b."sesudah_diskon" + ROUND(b."sesudah_diskon" * b."ppn_pct" / 100.0) + b."materai"
  FROM "bersih" b
 WHERE b."id" = i."id";

ALTER TABLE "billing"."invoice"
  ADD CONSTRAINT "invoice_total_final_chk" CHECK (("status" = 'Final') = ("total_final" IS NOT NULL));

CREATE INDEX "kunjungan_waktu_kunjungan_id_idx" ON "encounter"."kunjungan" ("waktu_kunjungan" DESC, "id" DESC);
