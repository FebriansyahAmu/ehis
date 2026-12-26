import type { BatchStok } from "@/lib/inventory/bagiBatch";
import { db, type Tx } from "@/lib/db/prisma";
import type { ItemRef } from "./stockDal";

export async function kunciBatch({ itemJenis, itemId }: ItemRef, lokasiId: string, tx: Tx): Promise<BatchStok[]> {
  return tx.$queryRaw<BatchStok[]>`
    SELECT id::text AS id, batch_no AS "batchNo", to_char(expiry_date, 'YYYY-MM-DD') AS kedaluwarsa, qty_on_hand AS jumlah
    FROM inventory.stock_batch
    WHERE location_id = ${lokasiId}::uuid AND item_jenis = ${itemJenis}::inventory."ItemJenis" AND item_id = ${itemId}::uuid AND qty_on_hand > 0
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

export interface TempatBerstok {
  tempatId: string;
  id: string | null;
  batchNo: string | null;
  kedaluwarsa: string | null;
  jumlah: number | null;
}

export function listTempatBerstok(kunjunganId: string, kodeObat: string, jenis: readonly string[], tx?: Tx) {
  return db(tx).$queryRaw<(TempatBerstok & { nama: string; jenis: string })[]>`
    SELECT tempat.id::text AS "tempatId", tempat.nama, tempat.location_type::text AS jenis,
      batch.id::text AS id, batch.batch_no AS "batchNo", to_char(batch.expiry_date, 'YYYY-MM-DD') AS kedaluwarsa, batch.qty_on_hand AS jumlah
    FROM encounter.kunjungan AS kunjungan
    JOIN master.location AS ruangan ON ruangan.id = kunjungan.ruangan_id
    JOIN master.location AS tempat ON tempat.organization_id = ruangan.organization_id
      AND tempat.location_type::text = ANY(${[...jenis]}) AND tempat.active AND tempat.deleted_at IS NULL
    LEFT JOIN master.obat AS obat ON obat.kode = ${kodeObat} AND obat.deleted_at IS NULL
    LEFT JOIN inventory.stock_batch AS batch ON batch.location_id = tempat.id AND batch.item_jenis = 'Obat'
      AND batch.item_id = obat.id AND batch.qty_on_hand > 0
    WHERE kunjungan.id = ${kunjunganId}::uuid
    ORDER BY tempat.location_type ASC, tempat.nama ASC, batch.expiry_date ASC NULLS LAST, batch.created_at ASC, batch.id ASC`;
}
