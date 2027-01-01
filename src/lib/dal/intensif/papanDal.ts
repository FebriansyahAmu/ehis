import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";
import { JENIS_INTENSIF } from "@/lib/ruangan/jenisRuangan";
import { BELUM_DIPAKAI } from "@/lib/spri/spriPasien";
import { RIWAYAT_RAWAT, VENTILASI_BERJALAN } from "./rawatDal";

export { listAsalIgd } from "./rawatDal";

const IDENTITAS = {
  id: true,
  unit: true,
  areaRawat: true,
  dpjpId: true,
  pasien: { select: { nama: true, noRm: true, gender: true, tanggalLahir: true } },
} satisfies Prisma.KunjunganSelect;

export function listPasien() {
  return db().kunjungan.findMany({
    where: {
      areaRawat: "Intensif",
      deletedAt: null,
      OR: [
        { status: "InService", selesaiAt: null, spriRiwayat: { none: { status: "Dikonsumsi", deletedAt: null } } },
        { status: "Completed", unit: "IGD", bedAllocations: { some: { status: "Occupied" } } },
        { status: "Completed", unit: "IGD", spriRiwayat: { some: { status: { in: [...BELUM_DIPAKAI] }, deletedAt: null } } },
      ],
    },
    select: {
      ...IDENTITAS,
      patientId: true,
      ruanganId: true,
      kelas: true,
      dilayaniAt: true,
      waktuKunjungan: true,
      ventilasi: VENTILASI_BERJALAN,
      mutasi: {
        where: { status: { in: ["Diajukan", "Selesai"] } },
        select: { id: true, status: true, selesaiAt: true, dariKelas: true, keKelas: true, dariRuanganId: true, keRuanganId: true, keRuanganNama: true },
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
    select: { ...IDENTITAS, ...RIWAYAT_RAWAT, kelas: true, ruanganId: true, asalMasuk: true },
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
      dariKelas: true,
      keRuanganId: true,
      keRuanganNama: true,
      keKelas: true,
      keBedKode: true,
      diajukanAt: true,
      lembarTransfer: true,
      kunjungan: { select: { ...IDENTITAS, ...RIWAYAT_RAWAT, kelas: true } },
    },
    orderBy: { diajukanAt: "asc" },
  });
}

export function listPindahan() {
  return db().mutasi.findMany({
    where: {
      status: "Diajukan",
      dariKelas: { in: [...JENIS_INTENSIF] },
      keKelas: { notIn: [...JENIS_INTENSIF] },
      kunjungan: { status: "InService", selesaiAt: null, deletedAt: null },
    },
    select: {
      id: true,
      dariRuanganNama: true,
      dariKelas: true,
      keKelas: true,
      keRuanganNama: true,
      keBedKode: true,
      diajukanAt: true,
      alasan: true,
      lembarDiisiAt: true,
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
      order: { kunjunganId: { in: kunjunganIds }, isObatPulang: false, deletedAt: null },
    },
    select: {
      kodeObat: true,
      namaObat: true,
      kategori: true,
      isHAM: true,
      rute: true,
      durasiHari: true,
      dihentikanAt: true,
      instruksi: { select: { jenis: true, berlakuSampai: true }, orderBy: { createdAt: "asc" } },
      order: { select: { kunjunganId: true, status: true, createdAt: true, kunjungan: { select: { unit: true, areaRawat: true, status: true } } } },
    },
  });
}

export function listPenilaian(kunjunganIds: string[]) {
  return db().penilaianIntensif.findMany({
    where: { kunjunganId: { in: kunjunganIds } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, kunjunganId: true, arah: true, jawaban: true, mutasiId: true, jenisRuangan: true, memenuhi: true, prioritas: true,
      alasan: true, penilai: true, dokter: true, disetujuiAt: true, createdAt: true,
    },
  });
}

export function listPerluKonfirmasi(dokterPegawaiId: string) {
  return db().penilaianIntensif.findMany({
    where: { dokterPegawaiId, disetujuiAt: null, kunjungan: { deletedAt: null } },
    orderBy: { createdAt: "asc" },
    take: 50,
    select: {
      id: true, arah: true, jawaban: true, darurat: true, memenuhi: true, prioritas: true, alasan: true, ruanganNama: true, penilai: true, createdAt: true,
      kunjungan: { select: { id: true, pasien: { select: { nama: true, noRm: true } } } },
    },
  });
}

export async function listJenisBerkriteria(): Promise<string[]> {
  const berlaku = await db().kriteriaIntensif.findMany({ where: { status: "Berlaku" }, select: { jenisRuangan: true } });
  return berlaku.map((k) => k.jenisRuangan);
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
