// kecelakaanDal — akses Prisma MURNI encounter.Kecelakaan (1:1 kunjungan). Tanpa aturan bisnis.
// Terima `tx?` (transaksi dimiliki Service). Mapping FE↔entity di-resolve Service. Enum = TEXT.

import { db, type Tx } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";

export interface KendaraanRow {
  jenis: string;
  noPol: string;
  peran: string;
}

export interface KecelakaanData {
  jenis: string;
  tglKejadian: Date | null;
  waktuKejadian: string | null;
  provinsi: string | null;
  lokasi: string | null;
  kronologi: string | null;
  mekanismeTrauma: string | null;
  statusLp: string | null;
  noLapPol: string | null;
  satuanPolisi: string | null;
  kendaraan: KendaraanRow[];
  penjaminLanjutan: string | null;
  statusKoordinasiJr: string | null;
  namaPerusahaan: string | null;
  npp: string | null;
  noKpj: string | null;
  jenisPekerjaan: string | null;
  lokasiKerja: string | null;
  lingkupKerja: string | null;
  statusLaporanKk: string | null;
  isPlkk: boolean;
  penjaminBadan: string | null;
  statusPenjaminanKk: string | null;
  noJaminanKk: string | null;
  suplesi: boolean;
  noSepSuplesi: string | null;
  statusKlaim: string;
  nomorKlaim: string | null;
}

export type KecelakaanEntity = Awaited<ReturnType<typeof findByKunjungan>>;

export function findByKunjungan(kunjunganId: string, tx?: Tx) {
  return db(tx).kecelakaan.findFirst({ where: { kunjunganId, deletedAt: null } });
}

const keBaris = ({ kendaraan, ...rest }: KecelakaanData) => ({
  ...rest,
  kendaraan: kendaraan as unknown as Prisma.InputJsonValue,
});

export async function buat(kunjunganId: string, data: KecelakaanData, tx?: Tx) {
  const [baris] = await db(tx).kecelakaan.createManyAndReturn({
    data: [{ kunjunganId, ...keBaris(data) }],
    skipDuplicates: true,
  });
  return baris ?? null;
}

export async function perbarui(kunjunganId: string, version: number, data: KecelakaanData, tx?: Tx) {
  const [baris] = await db(tx).kecelakaan.updateManyAndReturn({
    where: { kunjunganId, version, deletedAt: null },
    data: { ...keBaris(data), version: { increment: 1 } },
  });
  return baris ?? null;
}
