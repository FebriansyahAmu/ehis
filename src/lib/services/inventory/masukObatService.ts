import * as stokDal from "@/lib/dal/inventory/stockDal";
import type { Tx } from "@/lib/db/prisma";
import type { RujukanStok } from "./keluarObatService";
import { movementService } from "./movementService";

export interface BatchKembali {
  batchNo: string;
  kedaluwarsa: Date | null;
  jumlah: number;
}

const BATCH_UMUM = "UMUM";

export function bagiKembali(asal: readonly BatchKembali[], jumlah: number, sudahMasuk = 0): BatchKembali[] {
  const bagian: BatchKembali[] = [];
  let sisa = jumlah;
  let lewati = sudahMasuk;
  for (const batch of [...asal].reverse()) {
    const dilewati = Math.min(lewati, batch.jumlah);
    lewati -= dilewati;
    const ambil = Math.min(sisa, batch.jumlah - dilewati);
    if (ambil <= 0) continue;
    bagian.push({ ...batch, jumlah: ambil });
    sisa -= ambil;
  }
  return sisa > 0 ? [...bagian, { batchNo: BATCH_UMUM, kedaluwarsa: null, jumlah: sisa }] : bagian;
}

export async function kembalikanKeDepo(
  { depoKode, kodeObat, asal, jumlah, sudahMasuk }: {
    depoKode: string | null; kodeObat: string; asal: readonly BatchKembali[]; jumlah: number; sudahMasuk: number;
  },
  rujukan: RujukanStok, tx: Tx,
): Promise<boolean> {
  const lokasi = depoKode ? await stokDal.findLocationIdByKode(depoKode, tx) : null;
  const [obat] = await stokDal.findObatByKodes([kodeObat], tx);
  if (!lokasi || !obat) return false;
  for (const { batchNo, kedaluwarsa, jumlah: qty } of bagiKembali(asal, jumlah, sudahMasuk)) {
    await movementService.postMovement(
      { jenis: "IN", itemJenis: "Obat", itemId: obat.id, toLocationId: lokasi.id, batchNo, expiryDate: kedaluwarsa, qty }, rujukan, tx,
    );
  }
  return true;
}
