import { systemClock, type Clock } from "@/lib/core/clock";
import * as batchDal from "@/lib/dal/inventory/batchObatDal";
import * as stokDal from "@/lib/dal/inventory/stockDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { bagiFefo, batchStokLewat, lewatKedaluwarsa, pasangBatch, type BagianBatch, type BatchStok, type BatchTertulis } from "@/lib/inventory/bagiBatch";
import { rsDayKey, rsTanggal } from "@/lib/time/rsTime";
import { movementService } from "./movementService";

export interface ObatKeluar {
  id: string;
  kodeObat: string;
  jumlah: number;
  tertulis?: readonly BatchTertulis[];
}

export interface RujukanStok {
  refType: string;
  refId: string;
  petugas: string;
  actorId: string;
}

export interface StokObat {
  jumlah: number;
  batch: BatchStok[];
}

function tolakBatchLewat(stok: readonly BatchStok[], { tertulis = [] }: ObatKeluar, hariIni: string): void {
  const lewat = batchStokLewat(stok, tertulis, hariIni);
  if (!lewat?.kedaluwarsa) return;
  const pesan = `Batch ${lewat.batchNo} di stok tercatat kedaluwarsa ${rsTanggal(new Date(lewat.kedaluwarsa))}. Jangan diserahkan, ambil batch lain`;
  throw Errors.validation(pesan, { fields: { batch: pesan } });
}

function bagi(stok: readonly BatchStok[], { jumlah, tertulis }: ObatKeluar, hariIni: string) {
  if (tertulis?.length) return pasangBatch(stok, tertulis, hariIni);
  const { bagian } = bagiFefo(stok, jumlah, hariIni);
  return { tercatat: bagian, keluar: bagian };
}

export function makeKeluarObatService({ clock = systemClock }: { clock?: Clock } = {}) {
  const hariIni = () => rsDayKey(clock.now());

  async function keluarkan(
    depoKode: string | null, daftar: readonly ObatKeluar[], rujukan: RujukanStok, tx: Tx,
  ): Promise<Map<string, BagianBatch[]>> {
    const lokasi = depoKode ? await stokDal.findLocationIdByKode(depoKode, tx) : null;
    const obat = new Map((await stokDal.findObatByKodes(daftar.map((o) => o.kodeObat), tx)).map((o) => [o.kode, o.id]));
    const urut = daftar.filter((o) => o.jumlah > 0).sort((a, b) => a.kodeObat.localeCompare(b.kodeObat));
    const hasil = new Map<string, BagianBatch[]>();
    for (const baris of urut) {
      const obatId = obat.get(baris.kodeObat);
      const asal = lokasi && obatId ? { itemJenis: "Obat" as const, itemId: obatId, fromLocationId: lokasi.id } : null;
      const stok = asal ? await batchDal.kunciBatchObat(asal.itemId, asal.fromLocationId, tx) : [];
      tolakBatchLewat(stok, baris, hariIni());
      const { tercatat, keluar } = bagi(stok, baris, hariIni());
      hasil.set(baris.id, tercatat);
      if (!asal) continue;
      for (const { batchNo, jumlah } of keluar) {
        await movementService.postMovement({ jenis: "OUT", ...asal, batchNo, qty: jumlah }, rujukan, tx);
      }
    }
    return hasil;
  }

  async function stokDepo(depoKode: string | null, obatIds: readonly string[]): Promise<Map<string, StokObat>> {
    const unik = [...new Set(obatIds)];
    const stok = new Map<string, StokObat>(unik.map((id) => [id, { jumlah: 0, batch: [] }]));
    if (!depoKode || unik.length === 0) return stok;
    for (const { obatId, ...batch } of await batchDal.listBatchObat(unik, depoKode)) {
      const milik = stok.get(obatId);
      if (!milik || lewatKedaluwarsa(batch.kedaluwarsa, hariIni())) continue;
      milik.jumlah += batch.jumlah;
      milik.batch.push(batch);
    }
    return stok;
  }

  return { keluarkan, stokDepo };
}

export const keluarObatService = makeKeluarObatService();
