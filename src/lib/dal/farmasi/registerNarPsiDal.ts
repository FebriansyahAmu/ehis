// registerNarPsiDal — akses Prisma MURNI untuk laporan Register Narkotika & Psikotropika.
// Katalog N/P (master.Obat golongan) · saldo & ledger (inventory) · identitas resep (medicalrecord).
// Tanpa aturan bisnis (itu di registerNarPsiService). Cross-schema = soft-ref by id.

import { db, type Tx } from "@/lib/db/prisma";

/** Obat golongan Narkotika_* / Psikotropika_* (belum dihapus). */
export function listObatNarPsi(tx?: Tx) {
  return db(tx).obat.findMany({
    where: {
      deletedAt: null,
      OR: [{ golongan: { startsWith: "Narkotika" } }, { golongan: { startsWith: "Psikotropika" } }],
    },
    select: {
      id: true, kode: true, namaGenerik: true, namaDagang: true, kekuatan: true, bentuk: true,
      satuanTerkecil: true, golongan: true,
    },
  });
}

export function listBalances(itemIds: string[], tx?: Tx) {
  return db(tx).stockBalance.findMany({
    where: { itemJenis: "Obat", itemId: { in: itemIds } },
    select: { itemId: true, locationId: true, qtyOnHand: true, reorderPoint: true },
  });
}

/** Ledger sejak `sejak` (termasuk sesudah bulan laporan — dipakai menghitung mundur saldo awal). */
export function listMovementsSince(itemIds: string[], sejak: Date, tx?: Tx) {
  return db(tx).stockMovement.findMany({
    where: { itemJenis: "Obat", itemId: { in: itemIds }, createdAt: { gte: sejak } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true, itemId: true, jenis: true, qty: true, fromLocationId: true, toLocationId: true,
      refType: true, refNo: true, refId: true, alasan: true, petugas: true, createdAt: true,
    },
  });
}

export function findLocationNames(ids: string[], tx?: Tx) {
  return db(tx).location.findMany({ where: { id: { in: ids } }, select: { id: true, nama: true } });
}

/** Identitas order resep (pasien · dokter · dispensing terakhir) untuk baris Keluar. */
export function listResepIdentitas(ids: string[], tx?: Tx) {
  return db(tx).resepOrder.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      penulis: true,
      kunjungan: { select: { pasien: { select: { noRm: true, nama: true } } } },
      dispensings: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { apoteker: true, petugas2Nar: true, narDoubleCheck: true },
      },
    },
  });
}
