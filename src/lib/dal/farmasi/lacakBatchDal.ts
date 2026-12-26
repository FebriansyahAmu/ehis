import { Prisma } from "@/generated/prisma/client";
import { polaMengandung } from "@/lib/db/polaCari";
import { db } from "@/lib/db/prisma";
import type { AsalBarang, BatchDitemukanDTO, JenisBarang } from "@/lib/schemas/farmasi/lacakBatch";

export interface Barang {
  jenis: JenisBarang;
  itemId: string;
}

export interface BatchTercatat {
  id: string;
  lokasi: string;
  jumlah: number;
}

export interface Penerima {
  kunjunganId: string;
  noRM: string;
  nama: string;
  noHp: string | null;
  unit: string;
  ruangan: string | null;
  status: string;
  jumlah: number;
  kembali: number;
  pertama: Date;
  terakhir: Date;
  asal: AsalBarang[];
  perkiraan: boolean;
  resepId: string | null;
  total: number;
}

const NARKOTIKA = Prisma.sql`item.kategori IN ('Narkotika', 'Psikotropika')`;

const DOSIS_BERLAKU = Prisma.sql`NOT EXISTS (
  SELECT 1 FROM medicalrecord.mar_entry baru
  WHERE baru.resep_item_id = entri.resep_item_id AND baru.tanggal = entri.tanggal AND baru.shift = entri.shift AND baru.jadwal = entri.jadwal
    AND (baru.created_at, baru.id) > (entri.created_at, entri.id)
)`;

const nomor = (kolom: Prisma.Sql) => Prisma.sql`UPPER(BTRIM(${kolom}))`;

export function cariBatch(q: string, batas: number) {
  const pola = polaMengandung(q);
  const batchNo = Prisma.sql`batch.batch_no`;
  return db().$queryRaw<BatchDitemukanDTO[]>`
    WITH temuan AS (
      SELECT batch.item_jenis::text AS jenis, batch.item_id, ${nomor(batchNo)} AS batch_no, batch.expiry_date AS kedaluwarsa, batch.qty_on_hand AS sisa
        FROM inventory.stock_batch batch WHERE ${batchNo} ILIKE ${pola}
      UNION ALL
      SELECT 'Obat', obat.id, ${nomor(batchNo)}, batch.kedaluwarsa, 0
        FROM medicalrecord.resep_dispensing_batch batch
        JOIN medicalrecord.resep_item item ON item.id = batch.resep_item_id
        JOIN master.obat obat ON obat.kode = item.kode_obat AND obat.deleted_at IS NULL
        WHERE batch.batch_id IS NULL AND ${batchNo} ILIKE ${pola}
      UNION ALL
      SELECT 'Obat', obat.id, ${nomor(batchNo)}, batch.kedaluwarsa, 0
        FROM medicalrecord.mar_entry_batch batch
        JOIN medicalrecord.mar_entry entri ON entri.id = batch.mar_entry_id
        JOIN medicalrecord.resep_item item ON item.id = entri.resep_item_id
        JOIN master.obat obat ON obat.kode = item.kode_obat AND obat.deleted_at IS NULL
        WHERE batch.batch_id IS NULL AND ${batchNo} ILIKE ${pola}
    ), batch AS (
      SELECT jenis, item_id, batch_no, MAX(kedaluwarsa) AS kedaluwarsa, SUM(sisa)::int AS sisa FROM temuan GROUP BY jenis, item_id, batch_no
    )
    SELECT batch.jenis, batch.item_id::text AS "itemId", batch.batch_no AS "batchNo",
      COALESCE(obat.nama_generik, bmhp.nama) AS nama,
      CASE WHEN obat.id IS NULL THEN CONCAT_WS(' · ', NULLIF(bmhp.merek, ''), NULLIF(bmhp.ukuran, ''))
        ELSE CONCAT_WS(' · ', NULLIF(obat.kekuatan, ''), NULLIF(obat.bentuk, ''), NULLIF(obat.nama_dagang, '')) END AS keterangan,
      LOWER(COALESCE(NULLIF(obat.satuan_terkecil, ''), NULLIF(bmhp.satuan, ''), 'unit')) AS satuan,
      TO_CHAR(batch.kedaluwarsa, 'YYYY-MM-DD') AS kedaluwarsa, batch.sisa
    FROM batch
    LEFT JOIN master.obat obat ON batch.jenis = 'Obat' AND obat.id = batch.item_id
    LEFT JOIN master.bmhp bmhp ON batch.jenis = 'BMHP' AND bmhp.id = batch.item_id
    WHERE obat.id IS NOT NULL OR bmhp.id IS NOT NULL
    ORDER BY (batch.batch_no = ${q.toUpperCase()}) DESC, batch.kedaluwarsa DESC NULLS LAST, batch.batch_no ASC, nama ASC
    LIMIT ${batas}`;
}

export async function findKode({ jenis, itemId }: Barang): Promise<{ kode: string } | null> {
  const dicari = { where: { id: itemId }, select: { kode: true } };
  return jenis === "Obat" ? db().obat.findUnique(dicari) : db().bmhp.findUnique(dicari);
}

export function listBatch({ jenis, itemId }: Barang, batchNo: string) {
  return db().$queryRaw<BatchTercatat[]>`
    SELECT batch.id::text AS id, COALESCE(lokasi.nama, 'Lokasi yang sudah dihapus') AS lokasi, batch.qty_on_hand AS jumlah
    FROM inventory.stock_batch batch
    LEFT JOIN master.location lokasi ON lokasi.id = batch.location_id
    WHERE batch.item_jenis = ${jenis}::inventory."ItemJenis" AND batch.item_id = ${itemId}::uuid AND ${nomor(Prisma.sql`batch.batch_no`)} = ${batchNo}
    ORDER BY batch.qty_on_hand DESC, lokasi.nama ASC`;
}

export function listPenerima({ kodeObat, batchIds, batchNo }: { kodeObat: string | null; batchIds: string[]; batchNo: string }, batas: number) {
  const milikBatch = Prisma.sql`(batch.batch_id = ANY(${batchIds}::uuid[]) OR (batch.batch_id IS NULL AND ${nomor(Prisma.sql`batch.batch_no`)} = ${batchNo}))`;
  return db().$queryRaw<Penerima[]>`
    WITH catatan AS (
      SELECT serah.kunjungan_id, serah.resep_order_id AS resep_id, batch.jumlah, serah.created_at AS waktu, 'Resep' AS asal, ${NARKOTIKA} AS tertulis
        FROM medicalrecord.resep_dispensing_batch batch
        JOIN medicalrecord.resep_dispensing serah ON serah.id = batch.dispensing_id
        JOIN medicalrecord.resep_item item ON item.id = batch.resep_item_id AND item.kode_obat = ${kodeObat}::text
        WHERE ${milikBatch}
      UNION ALL
      SELECT entri.kunjungan_id, item.resep_order_id, batch.jumlah, entri.created_at, 'Ruangan', TRUE
        FROM medicalrecord.mar_entry_batch batch
        JOIN medicalrecord.mar_entry entri ON entri.id = batch.mar_entry_id AND ${DOSIS_BERLAKU}
        JOIN medicalrecord.resep_item item ON item.id = entri.resep_item_id AND item.kode_obat = ${kodeObat}::text
        WHERE ${milikBatch}
      UNION ALL
      SELECT resep.kunjungan_id, resep.id, gerak.qty, gerak.created_at, 'Resep', FALSE
        FROM inventory.stock_movement gerak
        JOIN medicalrecord.resep_order resep ON resep.id = gerak.ref_id
        WHERE gerak.batch_id = ANY(${batchIds}::uuid[]) AND gerak.jenis = 'OUT' AND gerak.ref_type IN ('RESEP_DISPENSING', 'PENARIKAN_TROLI')
          AND NOT (gerak.ref_type = 'RESEP_DISPENSING' AND EXISTS (
            SELECT 1 FROM medicalrecord.resep_dispensing serah
            JOIN medicalrecord.resep_dispensing_batch batch ON batch.dispensing_id = serah.id
            WHERE serah.resep_order_id = gerak.ref_id
          ))
      UNION ALL
      SELECT resep.kunjungan_id, resep.id, -gerak.qty, gerak.created_at, 'Resep', NULL
        FROM inventory.stock_movement gerak
        JOIN medicalrecord.resep_order resep ON resep.id = gerak.ref_id
        WHERE gerak.batch_id = ANY(${batchIds}::uuid[]) AND gerak.jenis = 'IN' AND gerak.ref_type = 'PENGGANTIAN_OBAT'
      UNION ALL
      SELECT entri.kunjungan_id, gerak.ref_id, gerak.qty, gerak.created_at, 'Ruangan', FALSE
        FROM inventory.stock_movement gerak
        JOIN medicalrecord.mar_entry entri ON entri.id = (CASE WHEN gerak.ref_type = 'MAR' THEN gerak.ref_no::uuid END) AND ${DOSIS_BERLAKU}
        WHERE gerak.batch_id = ANY(${batchIds}::uuid[]) AND gerak.jenis = 'OUT' AND gerak.ref_type = 'MAR'
          AND NOT EXISTS (SELECT 1 FROM medicalrecord.mar_entry_batch batch WHERE batch.mar_entry_id = entri.id)
      UNION ALL
      SELECT bmhp.kunjungan_id, NULL::uuid, gerak.qty, gerak.created_at, 'BMHP', FALSE
        FROM inventory.stock_movement gerak
        JOIN medicalrecord.bmhp_order bmhp ON bmhp.id = gerak.ref_id
        WHERE gerak.batch_id = ANY(${batchIds}::uuid[]) AND gerak.jenis = 'OUT' AND gerak.ref_type = 'BMHP_ORDER'
    ), diterima AS (
      SELECT kunjungan_id, resep_id, asal, SUM(jumlah) AS jumlah, BOOL_OR(tertulis) AS tertulis,
        MIN(waktu) FILTER (WHERE jumlah > 0) AS pertama, MAX(waktu) FILTER (WHERE jumlah > 0) AS terakhir
      FROM catatan GROUP BY kunjungan_id, resep_id, asal HAVING SUM(jumlah) > 0
    ), penerima AS (
      SELECT kunjungan_id, SUM(jumlah)::int AS jumlah, MIN(pertama) AS pertama, MAX(terakhir) AS terakhir, ARRAY_AGG(DISTINCT asal) AS asal,
        NOT BOOL_OR(tertulis) AS perkiraan, (ARRAY_AGG(resep_id ORDER BY terakhir DESC) FILTER (WHERE resep_id IS NOT NULL))[1] AS resep_id
      FROM diterima GROUP BY kunjungan_id
    ), retur AS (
      SELECT resep.kunjungan_id, SUM(gerak.qty)::int AS jumlah
      FROM inventory.stock_movement gerak
      JOIN medicalrecord.resep_order resep ON resep.id = gerak.ref_id
      WHERE gerak.batch_id = ANY(${batchIds}::uuid[]) AND gerak.jenis = 'IN' AND gerak.ref_type = 'RESEP_RETUR'
      GROUP BY resep.kunjungan_id
    )
    SELECT kunjungan.id::text AS "kunjunganId", pasien.no_rm AS "noRM", pasien.nama, NULLIF(BTRIM(pasien.no_hp), '') AS "noHp",
      kunjungan.unit::text AS unit, ruangan.nama AS ruangan, kunjungan.status::text AS status,
      penerima.jumlah, COALESCE(retur.jumlah, 0) AS kembali, penerima.pertama, penerima.terakhir, penerima.asal, penerima.perkiraan,
      penerima.resep_id::text AS "resepId", (COUNT(*) OVER ())::int AS total
    FROM penerima
    JOIN encounter.kunjungan kunjungan ON kunjungan.id = penerima.kunjungan_id
    JOIN pendaftaran.pasien pasien ON pasien.id = kunjungan.patient_id
    LEFT JOIN master.location ruangan ON ruangan.id = kunjungan.ruangan_id
    LEFT JOIN retur ON retur.kunjungan_id = penerima.kunjungan_id
    ORDER BY (kunjungan.status = 'InService') DESC, penerima.terakhir DESC, kunjungan.id DESC
    LIMIT ${batas}`;
}
