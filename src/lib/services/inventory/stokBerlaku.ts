import { listBatchBarang, type ItemRef } from "@/lib/dal/inventory/stockDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { lewatKedaluwarsa } from "@/lib/inventory/bagiBatch";
import { rsDayKey } from "@/lib/time/rsTime";

interface BarisPindah extends ItemRef {
  batchNo?: string;
  qty: number;
}

export async function pastikanBerlaku(locationId: string, baris: readonly BarisPindah[], tx: Tx): Promise<void> {
  const hariIni = rsDayKey(new Date());
  const stok = await listBatchBarang(locationId, baris.map((b) => b.itemId), tx);
  for (const { itemJenis, itemId, batchNo, qty } of baris) {
    const ada = stok
      .filter((b) => b.itemJenis === itemJenis && b.itemId === itemId)
      .filter((b) => (batchNo ? b.batchNo === batchNo : !lewatKedaluwarsa(b.expiryDate?.toISOString().slice(0, 10) ?? null, hariIni)))
      .reduce((n, b) => n + b.qtyOnHand, 0);
    if (ada >= qty) continue;
    throw Errors.conflict(batchNo ? `Batch ${batchNo} di lokasi sumber tinggal ${ada}` : `Stok yang belum kedaluwarsa di lokasi sumber tinggal ${ada}`);
  }
}
