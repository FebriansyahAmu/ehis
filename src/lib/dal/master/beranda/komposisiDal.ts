import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";
import type { JenisKomposisi, KomposisiMaster } from "@/lib/master/beranda/komposisi";
import { DOKTER_BERTUGAS } from "./dokterBertugas";

const SUMBER: Record<JenisKomposisi, Prisma.Sql> = {
  obat: Prisma.sql`SELECT golongan::text AS kunci FROM master.obat WHERE deleted_at IS NULL`,
  laboratorium: Prisma.sql`SELECT kategori::text AS kunci FROM master.lab_test WHERE deleted_at IS NULL`,
  radiologi: Prisma.sql`SELECT modalitas::text AS kunci FROM master.rad_catalog WHERE deleted_at IS NULL`,
  dokter: Prisma.sql`SELECT x.spesialis_kode::text AS kunci FROM ${DOKTER_BERTUGAS}`,
  ruangan: Prisma.sql`SELECT location_type::text AS kunci FROM master.location WHERE deleted_at IS NULL AND active`,
  tempatTidur: Prisma.sql`SELECT CASE WHEN l.location_type = 'Rawat_Inap' THEN l.kelas::text ELSE l.location_type::text END AS kunci
    FROM master.bed b JOIN master.location l ON l.id = b.location_id
    WHERE b.deleted_at IS NULL AND b.status = 'active' AND l.deleted_at IS NULL AND l.active`,
};

export async function komposisi(jenis: readonly JenisKomposisi[]): Promise<KomposisiMaster> {
  if (jenis.length === 0) return {};
  const bagian = jenis.map(
    (j) => Prisma.sql`SELECT ${j}::text AS jenis, x.kunci, count(*)::int AS jumlah FROM (${SUMBER[j]}) x GROUP BY x.kunci`,
  );
  const baris = await db().$queryRaw<{ jenis: JenisKomposisi; kunci: string | null; jumlah: number }[]>(
    Prisma.join(bagian, " UNION ALL "),
  );
  return Object.fromEntries(
    jenis.map((j) => [j, baris.filter((b) => b.jenis === j).map(({ kunci, jumlah }) => ({ kunci, jumlah }))]),
  );
}
