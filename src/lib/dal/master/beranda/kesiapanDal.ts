import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";
import type { ButirKesiapan, KunciKesiapan } from "@/lib/master/beranda/kesiapan";
import { JENIS_INAP, JENIS_INTENSIF } from "@/lib/ruangan/jenisRuangan";
import type { JenisLayanan } from "@/lib/services/tarif/kunciTarif";
import { DOKTER_BERTUGAS } from "./dokterBertugas";

export type TarifDibutuhkan = Record<JenisLayanan, string[][]>;

interface Acuan {
  hariIni: string;
  tarif: TarifDibutuhkan;
}

const TINDAKAN = Prisma.sql`master.tindakan x WHERE x.deleted_at IS NULL AND x.active`;
const LAB = Prisma.sql`master.lab_test x WHERE x.deleted_at IS NULL AND x.active`;
const RADIOLOGI = Prisma.sql`master.rad_catalog x WHERE x.deleted_at IS NULL AND x.status = 'Aktif'`;
const OBAT = Prisma.sql`master.obat x WHERE x.deleted_at IS NULL AND x.status = 'Aktif'`;
const BMHP = Prisma.sql`master.bmhp x WHERE x.deleted_at IS NULL AND x.status = 'Aktif'`;
const RUANGAN_AKTIF = Prisma.sql`l.deleted_at IS NULL AND l.active`;

const berisi = (kolom: string) => Prisma.sql`COALESCE(btrim(x.${Prisma.raw(kolom)}), '') <> ''`;

const bertarif = (tabel: string, kolom: string, dibutuhkan: string[][]) => Prisma.sql`NOT EXISTS (
  SELECT 1 FROM jsonb_array_elements(${JSON.stringify(dibutuhkan)}::jsonb) AS ruang(pilihan) WHERE NOT EXISTS (
    SELECT 1 FROM master.${Prisma.raw(tabel)} t
    WHERE t.${Prisma.raw(kolom)} = x.id AND t.penjamin_kode = 'UMUM' AND jsonb_exists(ruang.pilihan, t.jenis_ruangan)))`;

const ATURAN: Record<KunciKesiapan, (acuan: Acuan) => { dari: Prisma.Sql; terisi: Prisma.Sql }> = {
  dokterRuangan: () => ({
    dari: DOKTER_BERTUGAS,
    terisi: Prisma.sql`EXISTS (SELECT 1 FROM master.penugasan_ruangan p JOIN master.location l ON l.id = p.location_id
      WHERE p.pegawai_id = x.pegawai_id AND ${RUANGAN_AKTIF})`,
  }),
  dokterStr: () => ({ dari: DOKTER_BERTUGAS, terisi: berisi("no_str") }),
  dokterSip: ({ hariIni }) => ({
    dari: DOKTER_BERTUGAS,
    terisi: Prisma.sql`${berisi("no_sip")} AND x.sip_berlaku_hingga >= ${hariIni}::date`,
  }),
  dokterDpjp: () => ({
    dari: Prisma.sql`${DOKTER_BERTUGAS} AND x.spesialis_kode NOT IN ('SpPK', 'SpRad')`,
    terisi: Prisma.sql`EXISTS (SELECT 1 FROM bpjs.dpjp_mapping m WHERE m.dokter_id = x.id)`,
  }),
  poliJadwal: () => ({
    dari: Prisma.sql`master.location x WHERE x.deleted_at IS NULL AND x.active AND x.location_type = 'Rawat_Jalan'`,
    terisi: Prisma.sql`EXISTS (SELECT 1 FROM master.jadwal_dokter j
      JOIN master.dokter d ON d.id = j.dokter_id AND d.deleted_at IS NULL AND d.status_praktik = 'Aktif'
      JOIN master.jadwal_slot s ON s.jadwal_id = j.id AND s.deleted_at IS NULL
      WHERE j.location_id = x.id AND j.status = 'Aktif')`,
  }),
  tindakanRuangan: () => ({
    dari: TINDAKAN,
    terisi: Prisma.sql`EXISTS (SELECT 1 FROM master.layanan_unit u JOIN master.location l ON l.id = u.location_id
      WHERE u.tindakan_id = x.id AND ${RUANGAN_AKTIF})`,
  }),
  laboratoriumRuangan: () => ({
    dari: LAB,
    terisi: Prisma.sql`EXISTS (SELECT 1 FROM master.layanan_unit_lab u JOIN master.location l ON l.id = u.location_id
      WHERE u.lab_test_id = x.id AND l.location_type = 'Laboratorium' AND ${RUANGAN_AKTIF})`,
  }),
  radiologiRuangan: () => ({
    dari: RADIOLOGI,
    terisi: Prisma.sql`EXISTS (SELECT 1 FROM master.layanan_unit_rad u JOIN master.location l ON l.id = u.location_id
      WHERE u.rad_catalog_id = x.id AND l.location_type = 'Radiologi' AND ${RUANGAN_AKTIF})`,
  }),
  obatDepo: () => ({
    dari: OBAT,
    terisi: Prisma.sql`EXISTS (SELECT 1 FROM master.formularium_obat f JOIN master.location l ON l.id = f.location_id
      WHERE f.obat_id = x.id AND ${RUANGAN_AKTIF})`,
  }),
  bmhpDepo: () => ({
    dari: BMHP,
    terisi: Prisma.sql`EXISTS (SELECT 1 FROM master.formularium_bmhp f JOIN master.location l ON l.id = f.location_id
      WHERE f.bmhp_id = x.id AND ${RUANGAN_AKTIF})`,
  }),
  tindakanTarif: ({ tarif }) => ({ dari: TINDAKAN, terisi: bertarif("tarif_tindakan", "tindakan_id", tarif.tindakan) }),
  laboratoriumTarif: ({ tarif }) => ({ dari: LAB, terisi: bertarif("tarif_lab_test", "lab_test_id", tarif.penunjang) }),
  radiologiTarif: ({ tarif }) => ({ dari: RADIOLOGI, terisi: bertarif("tarif_rad_catalog", "rad_catalog_id", tarif.penunjang) }),
  kamarTarif: () => ({
    dari: Prisma.sql`(SELECT DISTINCT CASE WHEN l.location_type = 'Rawat_Inap' THEN l.kelas::text ELSE l.location_type::text END AS kelas
      FROM master.location l
      WHERE ${RUANGAN_AKTIF} AND l.location_type::text = ANY(${[...JENIS_INAP]})) x WHERE x.kelas IS NOT NULL`,
    terisi: Prisma.sql`EXISTS (SELECT 1 FROM master.tarif_kamar t WHERE t.penjamin_kode = 'UMUM'
        AND (t.kelas = x.kelas OR (t.kelas = 'ICU' AND x.kelas = ANY(${[...JENIS_INTENSIF]}))))`,
  }),
  obatHarga: () => ({ dari: OBAT, terisi: Prisma.sql`x.harga_satuan > 0` }),
  bmhpHarga: () => ({ dari: BMHP, terisi: Prisma.sql`x.harga_satuan > 0` }),
  obatKfa: () => ({ dari: OBAT, terisi: Prisma.sql`COALESCE(btrim(x.kfa->>'poaKode'), '') ~ '^93\\d+$'` }),
  laboratoriumLoinc: () => ({ dari: LAB, terisi: berisi("loinc_code") }),
  parameterLoinc: () => ({
    dari: Prisma.sql`master.lab_parameter x JOIN master.lab_test t ON t.id = x.test_id WHERE t.deleted_at IS NULL AND t.active`,
    terisi: berisi("loinc_code"),
  }),
  radiologiLoinc: () => ({ dari: RADIOLOGI, terisi: berisi("loinc_code") }),
};

export function listRuangDipakai(): Promise<{ tipe: string; kelas: string | null }[]> {
  return db().$queryRaw`
    SELECT DISTINCT l.location_type::text AS tipe, l.kelas::text AS kelas FROM master.location l WHERE ${RUANGAN_AKTIF}`;
}

export async function hitung(kunci: readonly KunciKesiapan[], acuan: Acuan): Promise<ButirKesiapan[]> {
  if (kunci.length === 0) return [];
  const bagian = kunci.map((k) => {
    const { dari, terisi: syarat } = ATURAN[k](acuan);
    return Prisma.sql`SELECT ${k}::text AS kunci, count(*)::int AS total, count(*) FILTER (WHERE ${syarat})::int AS terisi FROM ${dari}`;
  });
  return db().$queryRaw<ButirKesiapan[]>(Prisma.join(bagian, " UNION ALL "));
}
