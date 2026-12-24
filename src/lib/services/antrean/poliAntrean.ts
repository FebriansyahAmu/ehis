import { kodePoliBaru } from "@/lib/antrean/aturan/kodePoli";
import * as pengaturanDal from "@/lib/dal/antrean/pengaturanDal";
import type { PoliEntity } from "@/lib/dal/antrean/pengaturanDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";

const PERCOBAAN_KODE = 5;

export interface LokasiPoli {
  locationId?: string | null;
  nama?: string | null;
}

export async function poliUntukLokasi(lokasi: LokasiPoli, tx: Tx): Promise<PoliEntity | null> {
  const terdaftar = await pengaturanDal.findPoliByLokasi(lokasi, tx);
  if (terdaftar) return terdaftar;
  const poliklinik = await pengaturanDal.findPoliklinik(lokasi, tx);
  if (!poliklinik) return null;

  const terpakai = new Set(await pengaturanDal.listKodePoli(tx));
  for (let ke = 0; ke < PERCOBAAN_KODE; ke += 1) {
    const kode = kodePoliBaru(poliklinik.nama, terpakai);
    await pengaturanDal.createPoliBilaBelum({ locationId: poliklinik.id, kode, aktif: false }, tx);
    const poli = await pengaturanDal.findPoliByLokasi({ locationId: poliklinik.id }, tx);
    if (poli) return poli;
    terpakai.add(kode);
  }
  throw Errors.internal("Gagal menyiapkan kode antrean poliklinik");
}
