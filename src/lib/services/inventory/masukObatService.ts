import * as stokDal from "@/lib/dal/inventory/stockDal";
import type { Tx } from "@/lib/db/prisma";
import { idTempat, type RujukanStok, type Tempat } from "./keluarObatService";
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

export async function masukkanObat(
  { tempat, kodeObat, asal, jumlah, sudahMasuk = 0 }: {
    tempat: Tempat; kodeObat: string; asal: readonly BatchKembali[]; jumlah: number; sudahMasuk?: number;
  },
  rujukan: RujukanStok, tx: Tx,
): Promise<boolean> {
  const toLocationId = await idTempat(tempat, tx);
  const [obat] = await stokDal.findObatByKodes([kodeObat], tx);
  if (!toLocationId || !obat) return false;
  for (const { batchNo, kedaluwarsa, jumlah: qty } of bagiKembali(asal, jumlah, sudahMasuk)) {
    await movementService.postMovement(
      { jenis: "IN", itemJenis: "Obat", itemId: obat.id, toLocationId, batchNo, expiryDate: kedaluwarsa, qty }, rujukan, tx,
    );
  }
  return true;
}

export async function balikkanKeluar(keluar: { refType: string; refNo: string }, rujukan: RujukanStok, tx: Tx): Promise<void> {
  for (const { itemJenis, itemId, fromLocationId, batch, qty } of await stokDal.listKeluarByRefNo(keluar.refType, keluar.refNo, tx)) {
    if (!fromLocationId || !batch) continue;
    await movementService.postMovement(
      { jenis: "IN", itemJenis, itemId, toLocationId: fromLocationId, batchNo: batch.batchNo, expiryDate: batch.expiryDate, qty }, rujukan, tx,
    );
  }
}
