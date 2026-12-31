import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";
import { JENIS_INTENSIF } from "@/lib/ruangan/jenisRuangan";

const IDENTITAS = {
  id: true,
  unit: true,
  areaRawat: true,
  dpjpId: true,
  pasien: { select: { nama: true, noRm: true, gender: true, tanggalLahir: true } },
} satisfies Prisma.KunjunganSelect;

export function listPasien() {
  return db().kunjungan.findMany({
    where: { areaRawat: "Intensif", status: "InService", selesaiAt: null, deletedAt: null },
    select: {
      ...IDENTITAS,
      ruanganId: true,
      dilayaniAt: true,
      waktuKunjungan: true,
      ventilasi: {
        where: { selesaiAt: null, deletedAt: null },
        select: { jenis: true, mulaiAt: true },
        orderBy: { mulaiAt: "desc" },
      },
      mutasi: {
        where: { status: { in: ["Diajukan", "Selesai"] } },
        select: { status: true, selesaiAt: true, dariKelas: true, keKelas: true, keRuanganId: true, keRuanganNama: true },
      },
    },
  });
}

export function listRuangan() {
  return db().location.findMany({
    where: { locationType: { in: [...JENIS_INTENSIF] } },
    select: {
      id: true,
      nama: true,
      locationType: true,
      active: true,
      deletedAt: true,
      beds: { where: { deletedAt: null }, select: { id: true, kode: true, nama: true, status: true } },
    },
    orderBy: { nama: "asc" },
  });
}

export function listAdmisi() {
  return db().kunjungan.findMany({
    where: { unit: "RawatInap", areaRawat: "Intensif", status: "Registered", deletedAt: null },
    select: {
      ...IDENTITAS,
      ruanganId: true,
      asalMasuk: true,
      waktuKunjungan: true,
      noKunjungan: true,
      version: true,
      sep: { select: { noSep: true, status: true } },
    },
    orderBy: { waktuKunjungan: "asc" },
  });
}

export function listPindah() {
  return db().mutasi.findMany({
    where: { status: "Diajukan", keKelas: { in: [...JENIS_INTENSIF] }, kunjungan: { status: "InService", selesaiAt: null, deletedAt: null } },
    select: {
      id: true,
      dariRuanganId: true,
      dariRuanganNama: true,
      keRuanganId: true,
      keRuanganNama: true,
      keBedKode: true,
      diajukanAt: true,
      kunjungan: { select: IDENTITAS },
    },
    orderBy: { diajukanAt: "asc" },
  });
}

export function listAlokasi(bedIds: string[]) {
  return db().bedAllocation.findMany({
    where: { bedId: { in: bedIds }, status: { in: ["Occupied", "Reserved"] } },
    select: { bedId: true, kunjunganId: true, status: true, kunjungan: { select: { pasien: { select: { nama: true } } } } },
  });
}

export function listObat(kunjunganIds: string[]) {
  return db().resepItem.findMany({
    where: {
      dihentikanAt: null,
      order: { kunjunganId: { in: kunjunganIds }, isObatPulang: false, deletedAt: null },
    },
    select: {
      kodeObat: true,
      namaObat: true,
      kategori: true,
      isHAM: true,
      rute: true,
      durasiHari: true,
      instruksi: { select: { jenis: true, berlakuSampai: true }, orderBy: { createdAt: "asc" } },
      order: { select: { kunjunganId: true, status: true, createdAt: true, kunjungan: { select: { unit: true } } } },
    },
  });
}

export function listPenilaian(kunjunganIds: string[]) {
  return db().penilaianIntensif.findMany({
    where: { kunjunganId: { in: kunjunganIds } },
    distinct: ["kunjunganId", "arah"],
    orderBy: { createdAt: "desc" },
    select: { kunjunganId: true, arah: true, jenisRuangan: true, memenuhi: true, prioritas: true, disetujuiAt: true, createdAt: true },
  });
}

export interface TandaVitalTerakhir {
  kunjunganId: string;
  sistolik: number;
  diastolik: number;
  spo2: number;
  waktu: Date;
}

export async function listTandaVital(kunjunganIds: string[]): Promise<TandaVitalTerakhir[]> {
  if (kunjunganIds.length === 0) return [];
  return db().$queryRaw<TandaVitalTerakhir[]>`
    SELECT k.id::text AS "kunjunganId", o.td_sistolik AS sistolik, o.td_diastolik AS diastolik, o.spo2, o.waktu_observasi AS waktu
      FROM unnest(${kunjunganIds}::uuid[]) AS k(id)
      CROSS JOIN LATERAL (
        SELECT td_sistolik, td_diastolik, spo2, waktu_observasi
          FROM medicalrecord.observation
         WHERE kunjungan_id = k.id
         ORDER BY waktu_observasi DESC
         LIMIT 1
      ) o`;
}
