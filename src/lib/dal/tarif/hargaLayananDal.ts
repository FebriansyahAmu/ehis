import { db, type Tx } from "@/lib/db/prisma";

export type PilihanTarif = readonly { penjaminKode: string; jenisRuangan: string }[];

export const tarifPilihan = (pilihan: PilihanTarif) => ({
  where: { OR: [...pilihan] },
  select: { penjaminKode: true, jenisRuangan: true, harga: true },
});

const hidup = (ids: string[]) => ({ id: { in: ids }, deletedAt: null });

export function listLab(ids: string[], pilihan: PilihanTarif, tx?: Tx) {
  return db(tx).labTest.findMany({
    where: hidup(ids),
    select: { id: true, kode: true, nama: true, kategori: true, tarif: tarifPilihan(pilihan) },
  });
}

export function listRad(ids: string[], pilihan: PilihanTarif, tx?: Tx) {
  return db(tx).radCatalog.findMany({
    where: hidup(ids),
    select: { id: true, kode: true, nama: true, modalitas: true, region: true, tarif: tarifPilihan(pilihan) },
  });
}

export function listTindakan(ids: string[], pilihan: PilihanTarif, tx?: Tx) {
  return db(tx).tindakan.findMany({
    where: hidup(ids),
    select: { id: true, kode: true, nama: true, kategori: true, tarif: tarifPilihan(pilihan) },
  });
}

export function listBmhp(ids: string[], tx?: Tx) {
  return db(tx).bmhp.findMany({
    where: hidup(ids),
    select: { id: true, kode: true, nama: true, satuan: true, kategori: true, hargaSatuan: true },
  });
}

export function listObat(kode: string[], tx?: Tx) {
  return db(tx).obat.findMany({
    where: { kode: { in: kode }, deletedAt: null },
    select: { kode: true, namaGenerik: true, namaDagang: true, kekuatan: true, golongan: true, isHAM: true, hargaSatuan: true },
  });
}
