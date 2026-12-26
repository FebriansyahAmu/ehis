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
      batch: { select: { batchNo: true, expiryDate: true } },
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
        select: {
          apoteker: true, petugas2Nar: true, narDoubleCheck: true, penerimaNama: true,
          batch: { select: { resepItemId: true, batchNo: true, kedaluwarsa: true } },
        },
      },
      items: { select: { id: true, kodeObat: true } },
    },
  });
}

export interface SisaDibuang {
  id: string;
  waktu: Date;
  kodeObat: string;
  noRM: string;
  namaPasien: string;
  jumlah: number | null;
  satuan: string | null;
  cara: string | null;
  petugas: string;
  saksi: string;
}

export function listSisaDibuang(kodeObat: string[], dari: Date, sampai: Date, tx?: Tx): Promise<SisaDibuang[]> {
  return db(tx).$queryRaw<SisaDibuang[]>`
    SELECT dosis.id::text AS id, dosis.created_at AS waktu, dosis.kode_obat AS "kodeObat", pasien.no_rm AS "noRM", pasien.nama AS "namaPasien",
      dosis.sisa_jumlah::float8 AS jumlah, dosis.sisa_satuan AS satuan, dosis.sisa_cara AS cara, dosis.perawat AS petugas, dosis.perawat2 AS saksi
    FROM (
      SELECT DISTINCT ON (entri.resep_item_id, entri.tanggal, entri.shift, entri.jadwal) entri.*, item.kode_obat
      FROM medicalrecord.mar_entry AS entri
      JOIN medicalrecord.resep_item AS item ON item.id = entri.resep_item_id
      WHERE item.kode_obat = ANY(${kodeObat}) AND entri.created_at >= ${dari}
      ORDER BY entri.resep_item_id, entri.tanggal, entri.shift, entri.jadwal, entri.created_at DESC, entri.id DESC
    ) AS dosis
    JOIN encounter.kunjungan AS kunjungan ON kunjungan.id = dosis.kunjungan_id
    JOIN pendaftaran.pasien AS pasien ON pasien.id = kunjungan.patient_id
    WHERE dosis.sisa = 'Dibuang' AND dosis.created_at < ${sampai}
    ORDER BY dosis.created_at ASC`;
}
