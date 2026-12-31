import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";
import type { JumlahMaster, KunciJumlah } from "@/lib/master/beranda/jumlah";
import { DOKTER_BERTUGAS } from "./dokterBertugas";

const HITUNG: Record<KunciJumlah, Prisma.Sql> = {
  unit: Prisma.sql`SELECT count(*) FROM master.organization WHERE deleted_at IS NULL AND NOT is_root`,
  ruangan: Prisma.sql`SELECT count(*) FROM master.location WHERE deleted_at IS NULL AND active`,
  tempatTidur: Prisma.sql`SELECT count(*) FROM master.bed b JOIN master.location l ON l.id = b.location_id
    WHERE b.deleted_at IS NULL AND b.status = 'active' AND l.deleted_at IS NULL AND l.active`,
  dokter: Prisma.sql`SELECT count(*) FROM master.dokter WHERE deleted_at IS NULL`,
  dokterAktif: Prisma.sql`SELECT count(*) FROM ${DOKTER_BERTUGAS}`,
  jadwalDokter: Prisma.sql`SELECT count(*) FROM master.jadwal_dokter j JOIN master.dokter d ON d.id = j.dokter_id
    WHERE j.status = 'Aktif' AND d.deleted_at IS NULL`,
  pegawai: Prisma.sql`SELECT count(*) FROM master.pegawai WHERE deleted_at IS NULL AND is_active`,
  akunAktif: Prisma.sql`SELECT count(*) FROM auth.users WHERE deleted_at IS NULL AND status = 'Active'`,
  obat: Prisma.sql`SELECT count(*) FROM master.obat WHERE deleted_at IS NULL`,
  bmhp: Prisma.sql`SELECT count(*) FROM master.bmhp WHERE deleted_at IS NULL`,
  tindakan: Prisma.sql`SELECT count(*) FROM master.tindakan WHERE deleted_at IS NULL`,
  laboratorium: Prisma.sql`SELECT count(*) FROM master.lab_test WHERE deleted_at IS NULL`,
  radiologi: Prisma.sql`SELECT count(*) FROM master.rad_catalog WHERE deleted_at IS NULL`,
  keperawatan: Prisma.sql`SELECT count(*) FROM master.sdki WHERE deleted_at IS NULL`,
  asesmen: Prisma.sql`SELECT count(*) FROM master.asesmen_item WHERE deleted_at IS NULL`,
  icd: Prisma.sql`SELECT count(*) FROM master.icd_code WHERE deleted_at IS NULL AND active`,
  skalaRisiko: Prisma.sql`SELECT count(*) FROM master.skala_instrument WHERE deleted_at IS NULL AND kategori = 'Risiko'`,
  skalaPenyakit: Prisma.sql`SELECT count(*) FROM master.skala_instrument WHERE deleted_at IS NULL AND kategori = 'Penyakit'`,
  kriteriaIntensif: Prisma.sql`SELECT count(DISTINCT jenis_ruangan) FROM master.kriteria_intensif WHERE deleted_at IS NULL`,
  triase: Prisma.sql`SELECT count(*) FROM master.triase_protocol WHERE deleted_at IS NULL`,
  enumStatus: Prisma.sql`SELECT count(*) FROM master.enum_entry WHERE deleted_at IS NULL`,
  templateAnamnesis: Prisma.sql`SELECT count(*) FROM master.template_anamnesis WHERE deleted_at IS NULL`,
  paket: Prisma.sql`SELECT count(*) FROM master.paket_layanan WHERE deleted_at IS NULL`,
};

export async function hitung(kunci: readonly KunciJumlah[]): Promise<JumlahMaster> {
  if (kunci.length === 0) return {};
  const bagian = kunci.map((k) => Prisma.sql`SELECT ${k}::text AS kunci, (${HITUNG[k]})::int AS jumlah`);
  const baris = await db().$queryRaw<{ kunci: KunciJumlah; jumlah: number }[]>(Prisma.join(bagian, " UNION ALL "));
  return Object.fromEntries(baris.map((b) => [b.kunci, b.jumlah]));
}
