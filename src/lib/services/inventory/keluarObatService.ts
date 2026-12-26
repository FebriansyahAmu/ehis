import { systemClock, type Clock } from "@/lib/core/clock";
import * as batchDal from "@/lib/dal/inventory/batchStokDal";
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
  refNo?: string;
  petugas: string;
  actorId: string;
}

export interface StokObat {
  jumlah: number;
  batch: BatchStok[];
  tercatat: BatchStok[];
}

export type Tempat = { kode: string | null } | { id: string };

interface OpsiKeluar {
  tujuanId?: string;
  sudahTerjadi?: boolean;
}

export async function idTempat(tempat: Tempat, tx: Tx): Promise<string | null> {
  if ("id" in tempat) return tempat.id;
  return tempat.kode ? (await stokDal.findLocationIdByKode(tempat.kode, tx))?.id ?? null : null;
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
    tempat: Tempat, daftar: readonly ObatKeluar[], rujukan: RujukanStok, tx: Tx, { tujuanId, sudahTerjadi = false }: OpsiKeluar = {},
  ): Promise<Map<string, BagianBatch[]>> {
    const fromLocationId = await idTempat(tempat, tx);
    const obat = new Map((await stokDal.findObatByKodes(daftar.map((o) => o.kodeObat), tx)).map((o) => [o.kode, o.id]));
    const urut = daftar.filter((o) => o.jumlah > 0).sort((a, b) => a.kodeObat.localeCompare(b.kodeObat));
    const gerak = tujuanId ? { jenis: "TRANSFER" as const, toLocationId: tujuanId } : { jenis: "OUT" as const };
    const hasil = new Map<string, BagianBatch[]>();
    for (const baris of urut) {
      const obatId = obat.get(baris.kodeObat);
      const barang = fromLocationId && obatId ? { itemJenis: "Obat" as const, itemId: obatId } : null;
      const stok = barang && fromLocationId ? await batchDal.kunciBatch(barang, fromLocationId, tx) : [];
      if (!sudahTerjadi) tolakBatchLewat(stok, baris, hariIni());
      const { tercatat, keluar } = bagi(stok, baris, hariIni());
      hasil.set(baris.id, tercatat);
      if (!barang) continue;
      for (const { batchNo, jumlah } of keluar) {
        await movementService.postMovement({ ...gerak, ...barang, fromLocationId, batchNo, qty: jumlah }, rujukan, tx);
      }
    }
    return hasil;
  }

  async function stokDepo(depoKode: string | null, obatIds: readonly string[]): Promise<Map<string, StokObat>> {
    const unik = [...new Set(obatIds)];
    const stok = new Map<string, StokObat>(unik.map((id) => [id, { jumlah: 0, batch: [], tercatat: [] }]));
    if (!depoKode || unik.length === 0) return stok;
    for (const { obatId, ...batch } of await batchDal.listBatchObat(unik, depoKode)) {
      const milik = stok.get(obatId);
      if (!milik) continue;
      milik.tercatat.push(batch);
      if (lewatKedaluwarsa(batch.kedaluwarsa, hariIni())) continue;
      milik.jumlah += batch.jumlah;
      milik.batch.push(batch);
    }
    return stok;
  }

  return { keluarkan, stokDepo };
}

export const keluarObatService = makeKeluarObatService();
