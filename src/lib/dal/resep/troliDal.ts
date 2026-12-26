import { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";
import type { PemakaianTroli, SelisihTempat } from "@/lib/resep/troli";

const KEMBALI = Prisma.sql`(
  SELECT COALESCE(SUM(COALESCE(baris.jumlah_diterima, baris.jumlah_kembalikan)), 0)::integer
  FROM medicalrecord.pengembalian_obat_item AS baris
  JOIN medicalrecord.pengembalian_obat AS dokumen ON dokumen.id = baris.pengembalian_id AND dokumen.deleted_at IS NULL
  WHERE baris.resep_item_id = item.id
)`;

const SELISIH = Prisma.sql`(
  SELECT gerak.tempat_id, SUM(gerak.dipakai)::integer AS dipakai, SUM(gerak.diganti)::integer AS diganti, SUM(gerak.dari_pasien)::integer AS dari_pasien
  FROM (
    SELECT dosis.tempat_id, dosis.jumlah AS dipakai, 0 AS diganti, 0 AS dari_pasien
    FROM (
      SELECT DISTINCT ON (entri.tanggal, entri.shift, entri.jadwal) entri.sumber_obat, entri.tempat_id, COALESCE(entri.jumlah, 0) AS jumlah
      FROM medicalrecord.mar_entry AS entri
      WHERE entri.resep_item_id = item.id
      ORDER BY entri.tanggal, entri.shift, entri.jadwal, entri.created_at DESC, entri.id DESC
    ) AS dosis
    WHERE dosis.sumber_obat IN ('TroliEmergensi', 'StokRuangan')
    UNION ALL
    SELECT penggantian.tempat_id, 0,
      CASE WHEN penggantian.lewat IN ('Depo', 'Resep', 'Alihan') THEN penggantian.jumlah ELSE -penggantian.jumlah END,
      CASE penggantian.lewat WHEN 'Resep' THEN penggantian.jumlah WHEN 'KePasien' THEN -penggantian.jumlah ELSE 0 END
    FROM medicalrecord.penggantian_obat AS penggantian
    WHERE penggantian.resep_item_id = item.id
  ) AS gerak
  GROUP BY gerak.tempat_id
  HAVING SUM(gerak.dipakai) <> SUM(gerak.diganti)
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

export function perbaruiTroliTerbuka(resepItemIds: readonly string[], tx: Tx): Promise<number> {
  return tx.$executeRaw`
    UPDATE medicalrecord.resep_item AS item
    SET troli_terbuka = EXISTS ${SELISIH}
    WHERE item.id = ANY(${[...resepItemIds]}::uuid[])`;
}

export interface TroliTerbuka extends SelisihTempat {
  resepItemId: string;
  tempatId: string | null;
  tempatNama: string | null;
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
  jumlah: number;
  dariPasien: number;
  terganti: number;
  kembali: number;
}

export function listTerbuka(resepItemIds?: readonly string[], tx?: Tx): Promise<TroliTerbuka[]> {
  const saring = resepItemIds ? Prisma.sql`AND item.id = ANY(${[...resepItemIds]}::uuid[])` : Prisma.empty;
  return db(tx).$queryRaw<TroliTerbuka[]>`
    SELECT item.id::text AS "resepItemId", selisih.tempat_id::text AS "tempatId", tempat.nama AS "tempatNama",
      resep.kunjungan_id::text AS "kunjunganId", resep.id::text AS "resepId", resep.status AS "statusResep",
      item.henti_sebelum_serah AS "hentiSebelumSerah", item.kode_obat AS "kodeObat", item.nama_obat AS "namaObat", item.kategori,
      resep.depo_kode AS "depoKode", resep.depo_nama AS "depoNama", pasien.no_rm AS "noRM", pasien.nama AS "namaPasien",
      kunjungan.ruangan_id::text AS "ruanganId", item.jumlah, selisih.dipakai, selisih.diganti, selisih.dari_pasien AS "dariPasien",
      troli.diganti AS terganti, ${KEMBALI} AS kembali
    FROM medicalrecord.resep_item AS item
    CROSS JOIN LATERAL ${SELISIH} AS selisih
    JOIN medicalrecord.resep_item_troli AS troli ON troli.resep_item_id = item.id
    JOIN medicalrecord.resep_order AS resep ON resep.id = item.resep_order_id
    JOIN encounter.kunjungan AS kunjungan ON kunjungan.id = resep.kunjungan_id
    JOIN pendaftaran.pasien AS pasien ON pasien.id = kunjungan.patient_id
    LEFT JOIN master.location AS tempat ON tempat.id = selisih.tempat_id
    WHERE item.troli_terbuka ${saring}
    ORDER BY resep.created_at ASC, item.id ASC, selisih.tempat_id ASC NULLS LAST
    LIMIT 200`;
}

export type LewatMasuk = "Depo" | "Resep" | "Alihan";
export type LewatKeluar = "Ditarik" | "KePasien" | "Dialihkan";

export interface CreatePenggantianData {
  id?: string;
  kunjunganId: string;
  resepItemId: string;
  tempatId?: string | null;
  namaObat: string;
  jumlah: number;
  lewat: LewatMasuk | LewatKeluar;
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

export async function createPenggantian(data: CreatePenggantianData[], tx: Tx): Promise<void> {
  await tx.penggantianObat.createMany({ data });
  await perbaruiTroliTerbuka([...new Set(data.map((d) => d.resepItemId))], tx);
}

export function findPenggantian(id: string, tx?: Tx) {
  return db(tx).penggantianObat.findUnique({ where: { id } });
}

export function listPenggantian(resepItemIds: readonly string[], tx?: Tx) {
  return db(tx).penggantianObat.findMany({
    where: { resepItemId: { in: [...resepItemIds] } },
    orderBy: { createdAt: "asc" },
    select: { resepItemId: true, tempatId: true, lewat: true, jumlah: true, batchNo: true, kedaluwarsa: true },
  });
}
