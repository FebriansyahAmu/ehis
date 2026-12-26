import { jumlahMasukStok, listBatchDiserahkan } from "@/lib/dal/pengembalian/pengembalianDal";
import { listPenggantian } from "@/lib/dal/resep/troliDal";
import type { Tx } from "@/lib/db/prisma";
import type { BatchKembali } from "@/lib/services/inventory/masukObatService";

export interface BatchPasien {
  asal: BatchKembali[];
  sudahMasuk: number;
}

const KE_TROLI: Record<string, 1 | -1> = { Resep: 1, KePasien: -1 };

export async function muatBatchPasien(resepItemIds: string[], tx: Tx): Promise<(resepItemId: string) => BatchPasien> {
  const [batch, kembali, penggantian] = await Promise.all([
    listBatchDiserahkan(resepItemIds, tx), jumlahMasukStok(resepItemIds, tx), listPenggantian(resepItemIds, tx),
  ]);
  return (resepItemId) => ({
    asal: batch.filter((b) => b.resepItemId === resepItemId),
    sudahMasuk: penggantian
      .filter((p) => p.resepItemId === resepItemId)
      .reduce((n, p) => n + (KE_TROLI[p.lewat] ?? 0) * p.jumlah, kembali.get(resepItemId) ?? 0),
  });
}
