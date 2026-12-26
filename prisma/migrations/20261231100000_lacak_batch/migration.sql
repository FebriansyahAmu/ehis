CREATE INDEX "stock_movement_batch_id_idx" ON "inventory"."stock_movement"("batch_id");
CREATE INDEX "resep_dispensing_batch_batch_id_idx" ON "medicalrecord"."resep_dispensing_batch"("batch_id");
CREATE INDEX "mar_entry_batch_batch_id_idx" ON "medicalrecord"."mar_entry_batch"("batch_id");
