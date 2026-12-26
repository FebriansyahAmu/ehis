import type { BatchStok } from "@/lib/inventory/bagiBatch";
import { db, type Tx } from "@/lib/db/prisma";

export async function kunciBatchObat(obatId: string, lokasiId: string, tx: Tx): Promise<BatchStok[]> {
  return tx.$queryRaw<BatchStok[]>`
    SELECT id::text AS id, batch_no AS "batchNo", to_char(expiry_date, 'YYYY-MM-DD') AS kedaluwarsa, qty_on_hand AS jumlah
    FROM inventory.stock_batch
    WHERE location_id = ${lokasiId}::uuid AND item_jenis = 'Obat' AND item_id = ${obatId}::uuid AND qty_on_hand > 0
    ORDER BY expiry_date ASC NULLS LAST, created_at ASC, id ASC
    FOR UPDATE`;
}

export function listBatchObat(obatIds: string[], lokasiKode: string, tx?: Tx) {
  return db(tx).$queryRaw<(BatchStok & { obatId: string })[]>`
    SELECT batch.item_id::text AS "obatId", batch.id::text AS id, batch.batch_no AS "batchNo",
      to_char(batch.expiry_date, 'YYYY-MM-DD') AS kedaluwarsa, batch.qty_on_hand AS jumlah
    FROM inventory.stock_batch AS batch
    JOIN master.location AS lokasi ON lokasi.id = batch.location_id AND lokasi.kode = ${lokasiKode} AND lokasi.deleted_at IS NULL
    WHERE batch.item_jenis = 'Obat' AND batch.item_id = ANY(${obatIds}::uuid[]) AND batch.qty_on_hand > 0
    ORDER BY batch.expiry_date ASC NULLS LAST, batch.created_at ASC, batch.id ASC`;
}
