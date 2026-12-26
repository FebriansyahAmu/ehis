import { systemClock, type Clock } from "@/lib/core/clock";
import { kunciBatch } from "@/lib/dal/inventory/batchStokDal";
import type { Tx } from "@/lib/db/prisma";
import { bagiFefo } from "@/lib/inventory/bagiBatch";
import { rsDayKey } from "@/lib/time/rsTime";
import { idTempat, type RujukanStok, type Tempat } from "./keluarObatService";
import { movementService } from "./movementService";

export interface BmhpKeluar {
  bmhpId: string | null;
  nama: string;
  satuan: string;
  jumlah: number;
}

export interface StokKurang {
  nama: string;
  satuan: string;
  kurang: number;
}

export function makeKeluarBmhpService({ clock = systemClock }: { clock?: Clock } = {}) {
  async function keluarkan(tempat: Tempat, daftar: readonly BmhpKeluar[], rujukan: RujukanStok, tx: Tx): Promise<StokKurang[]> {
    const fromLocationId = await idTempat(tempat, tx);
    const hariIni = rsDayKey(clock.now());
    const stokKurang: StokKurang[] = [];
    for (const { bmhpId, nama, satuan, jumlah } of [...daftar].sort((a, b) => (a.bmhpId ?? "").localeCompare(b.bmhpId ?? ""))) {
      const barang = bmhpId && fromLocationId ? { itemJenis: "BMHP" as const, itemId: bmhpId } : null;
      const stok = barang && fromLocationId ? await kunciBatch(barang, fromLocationId, tx) : [];
      const { bagian, kurang } = bagiFefo(stok, jumlah, hariIni);
      if (kurang > 0) stokKurang.push({ nama, satuan, kurang });
      if (!barang) continue;
      for (const { batchNo, jumlah: qty } of bagian) {
        await movementService.postMovement({ jenis: "OUT", ...barang, fromLocationId, batchNo, qty }, rujukan, tx);
      }
    }
    return stokKurang;
  }

  return { keluarkan };
}

export const keluarBmhpService = makeKeluarBmhpService();
