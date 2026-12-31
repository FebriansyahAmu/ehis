import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";
import type { PerubahanHarian, SumberPerubahan } from "@/lib/master/beranda/perubahan";

const bernama = (tabel: string, nama: string, saring: Prisma.Sql = Prisma.sql`true`) =>
  Prisma.sql`SELECT ${Prisma.raw(nama)}::text AS nama, created_at AS dibuat, updated_at AS diubah, deleted_at AS dihapus
    FROM master.${Prisma.raw(tabel)} WHERE ${saring}`;

const tanpaNama = (tabel: string) =>
  Prisma.sql`SELECT NULL::text AS nama, created_at AS dibuat, updated_at AS diubah, NULL::timestamptz AS dihapus FROM master.${Prisma.raw(tabel)}`;

const tautan = (tabel: string) =>
  Prisma.sql`SELECT NULL::text AS nama, created_at AS dibuat, created_at AS diubah, NULL::timestamptz AS dihapus FROM master.${Prisma.raw(tabel)}`;

const gabung = (...bagian: Prisma.Sql[]) => Prisma.join(bagian, " UNION ALL ");

const SUMBER: Record<SumberPerubahan, Prisma.Sql> = {
  unit: bernama("organization", "nama"),
  ruangan: bernama("location", "nama"),
  dokter: Prisma.sql`SELECT p.nama_lengkap AS nama, d.created_at AS dibuat, d.updated_at AS diubah, d.deleted_at AS dihapus
    FROM master.dokter d JOIN master.pegawai p ON p.id = d.pegawai_id`,
  jadwalDokter: Prisma.sql`SELECT p.nama_lengkap AS nama, j.created_at AS dibuat, j.updated_at AS diubah, NULL::timestamptz AS dihapus
    FROM master.jadwal_dokter j JOIN master.dokter d ON d.id = j.dokter_id JOIN master.pegawai p ON p.id = d.pegawai_id`,
  pegawai: bernama("pegawai", "nama_lengkap"),
  penugasan: Prisma.sql`SELECT p.nama_lengkap AS nama, r.created_at AS dibuat, r.updated_at AS diubah, NULL::timestamptz AS dihapus
    FROM master.penugasan_ruangan r JOIN master.pegawai p ON p.id = r.pegawai_id`,
  obat: bernama("obat", "nama_generik"),
  bmhp: bernama("bmhp", "nama"),
  tindakan: bernama("tindakan", "nama"),
  laboratorium: bernama("lab_test", "nama"),
  radiologi: bernama("rad_catalog", "nama"),
  keperawatan: bernama("sdki", "nama"),
  asesmen: bernama("asesmen_item", "nama"),
  skalaRisiko: bernama("skala_instrument", "nama", Prisma.sql`kategori = 'Risiko'`),
  skalaPenyakit: bernama("skala_instrument", "nama", Prisma.sql`kategori = 'Penyakit'`),
  kriteriaIntensif: bernama("kriteria_intensif", "replace(jenis_ruangan, '_', ' ')"),
  triase: bernama("triase_protocol", "nama"),
  enumStatus: bernama("enum_entry", "label"),
  templateAnamnesis: bernama("template_anamnesis", "label"),
  profilRs: Prisma.sql`SELECT NULL::text AS nama, '-infinity'::timestamptz AS dibuat, updated_at AS diubah, NULL::timestamptz AS dihapus FROM master.rs_profil`,
  layanan: gabung(tautan("layanan_unit"), tautan("layanan_unit_lab"), tautan("layanan_unit_rad")),
  persediaan: gabung(tautan("formularium_obat"), tautan("formularium_bmhp")),
  tarif: gabung(
    tanpaNama("tarif_tindakan"),
    tanpaNama("tarif_lab_test"),
    tanpaNama("tarif_rad_catalog"),
    tanpaNama("tarif_kamar"),
    tanpaNama("tarif_administrasi"),
  ),
  paket: bernama("paket_layanan", "nama"),
};

export async function listHarian(
  sumber: readonly SumberPerubahan[],
  { sejak, zona }: { sejak: Date; zona: string },
): Promise<PerubahanHarian[]> {
  const bagian = sumber.map((s) => Prisma.sql`SELECT ${s}::text AS sumber, x.nama, x.dibuat, x.diubah, x.dihapus FROM (${SUMBER[s]}) x`);
  return db().$queryRaw<PerubahanHarian[]>`
    WITH data AS (${Prisma.join(bagian, " UNION ALL ")}),
    kejadian AS (
      SELECT sumber, nama, 'baru' AS aksi, dibuat AS pada FROM data WHERE dibuat >= ${sejak}
      UNION ALL
      SELECT sumber, nama, 'diubah', diubah FROM data
        WHERE diubah >= ${sejak} AND dihapus IS NULL AND diubah > dibuat + interval '1 minute'
      UNION ALL
      SELECT sumber, nama, 'dihapus', dihapus FROM data WHERE dihapus >= ${sejak}
    )
    SELECT sumber,
      to_char(pada AT TIME ZONE ${zona}, 'YYYY-MM-DD') AS hari,
      (count(*) FILTER (WHERE aksi = 'baru'))::int AS baru,
      (count(*) FILTER (WHERE aksi = 'diubah'))::int AS diubah,
      (count(*) FILTER (WHERE aksi = 'dihapus'))::int AS dihapus,
      COALESCE((array_agg(nama ORDER BY pada DESC) FILTER (WHERE nama IS NOT NULL))[1:6], '{}') AS contoh
    FROM kejadian
    GROUP BY 1, 2`;
}
