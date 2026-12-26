import { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";
import type { PemakaianTroli } from "@/lib/resep/troli";

const KEMBALI = Prisma.sql`(
  SELECT COALESCE(SUM(COALESCE(baris.jumlah_diterima, baris.jumlah_kembalikan)), 0)::integer
  FROM medicalrecord.pengembalian_obat_item AS baris
  JOIN medicalrecord.pengembalian_obat AS dokumen ON dokumen.id = baris.pengembalian_id AND dokumen.deleted_at IS NULL
  WHERE baris.resep_item_id = item.id
)`;

export async function petaTroli(resepItemIds: string[], tx?: Tx): Promise<Map<string, PemakaianTroli>> {
  if (resepItemIds.length === 0) return new Map();
  const baris = await db(tx).$queryRaw<(PemakaianTroli & { id: string })[]>`
    SELECT item.id::text AS id, item.jumlah, troli.dipakai, troli.diganti, ${KEMBALI} AS kembali
    FROM medicalrecord.resep_item_troli AS troli
    JOIN medicalrecord.resep_item AS item ON item.id = troli.resep_item_id
    WHERE troli.resep_item_id = ANY(${resepItemIds}::uuid[])`;
  return new Map(baris.map(({ id, ...pemakaian }) => [id, pemakaian]));
}

export interface TroliPerluDiganti extends PemakaianTroli {
  resepItemId: string;
  kunjunganId: string;
  resepId: string;
  statusResep: string;
  hentiSebelumSerah: boolean;
  kodeObat: string;
  namaObat: string;
  kategori: string;
  depoKode: string | null;
  depoNama: string;
  noRM: string;
  namaPasien: string;
  ruanganId: string | null;
}

function pilihPerluDiganti(saring: Prisma.Sql, tx?: Tx): Promise<TroliPerluDiganti[]> {
  return db(tx).$queryRaw<TroliPerluDiganti[]>`
    SELECT troli.resep_item_id::text AS "resepItemId", resep.kunjungan_id::text AS "kunjunganId", resep.id::text AS "resepId",
      resep.status AS "statusResep", item.kode_obat AS "kodeObat", item.nama_obat AS "namaObat", item.kategori,
      resep.depo_kode AS "depoKode", resep.depo_nama AS "depoNama", pasien.no_rm AS "noRM", pasien.nama AS "namaPasien",
      kunjungan.ruangan_id::text AS "ruanganId", item.henti_sebelum_serah AS "hentiSebelumSerah",
      item.jumlah, troli.dipakai, troli.diganti, ${KEMBALI} AS kembali
    FROM (
      SELECT DISTINCT resep_item_id
      FROM medicalrecord.mar_entry
      WHERE sumber_obat IN ('TroliEmergensi', 'StokRuangan') ${saring}
    ) AS pernah
    JOIN medicalrecord.resep_item_troli AS troli ON troli.resep_item_id = pernah.resep_item_id AND troli.dipakai > troli.diganti
    JOIN medicalrecord.resep_item AS item ON item.id = troli.resep_item_id
    JOIN medicalrecord.resep_order AS resep ON resep.id = item.resep_order_id
    JOIN encounter.kunjungan AS kunjungan ON kunjungan.id = resep.kunjungan_id
    JOIN pendaftaran.pasien AS pasien ON pasien.id = kunjungan.patient_id
    ORDER BY resep.created_at ASC
    LIMIT 200`;
}

export const listPerluDiganti = (tx?: Tx): Promise<TroliPerluDiganti[]> => pilihPerluDiganti(Prisma.empty, tx);

export const findPerluDiganti = async (resepItemId: string, tx?: Tx): Promise<TroliPerluDiganti | undefined> =>
  (await pilihPerluDiganti(Prisma.sql`AND resep_item_id = ${resepItemId}::uuid`, tx))[0];

export interface CreatePenggantianData {
  id?: string;
  kunjunganId: string;
  resepItemId: string;
  namaObat: string;
  jumlah: number;
  lewat: "Depo" | "Resep";
  batchNo?: string;
  kedaluwarsa?: Date | null;
  petugas: string;
  pendamping?: string;
  pendampingProfesi?: string;
  pendampingPegawaiId?: string;
  pendampingBukti?: string;
  authorUserId: string;
  authorPegawaiId: string | null;
}

export function createPenggantian(data: CreatePenggantianData[], tx: Tx) {
  return tx.penggantianObat.createMany({ data });
}

export function findPenggantian(id: string, tx?: Tx) {
  return db(tx).penggantianObat.findUnique({ where: { id } });
}
