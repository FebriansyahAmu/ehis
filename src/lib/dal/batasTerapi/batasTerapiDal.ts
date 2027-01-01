import type { Prisma } from "@/generated/prisma/client";
import { RIWAYAT_RAWAT } from "@/lib/dal/intensif/rawatDal";
import { db, type Tx } from "@/lib/db/prisma";

const TERBARU = { createdAt: "desc" } as const;

const milikPasien = (patientIds: readonly string[]) => ({ kunjungan: { patientId: { in: [...patientIds] }, deletedAt: null } });

export function kunjungan(id: string, tx?: Tx) {
  return db(tx).kunjungan.findFirst({
    where: { id, deletedAt: null },
    select: {
      ...RIWAYAT_RAWAT,
      patientId: true,
      unit: true,
      status: true,
      disposisi: true,
      kelas: true,
      ruanganId: true,
      mutasi: {
        where: { status: "Selesai" },
        select: { id: true, selesaiAt: true, dariKelas: true, keKelas: true, dariRuanganId: true, keRuanganId: true },
      },
      spriRiwayat: { where: { status: "Dikonsumsi", deletedAt: null }, select: { riKunjunganId: true } },
    },
  });
}

export type KunjunganDirawat = NonNullable<Awaited<ReturnType<typeof kunjungan>>>;

export function daftarRingkas(patientIds: readonly string[], tx?: Tx) {
  return db(tx).batasTerapi.findMany({
    where: milikPasien(patientIds),
    orderBy: TERBARU,
    select: {
      id: true, kunjunganId: true, aksi: true, status: true, terapi: true, dokter: true, createdAt: true,
      kunjungan: { select: { patientId: true } },
    },
  });
}

export type BarisRingkas = Awaited<ReturnType<typeof daftarRingkas>>[number];

export function daftar(patientId: string, tx?: Tx) {
  return db(tx).batasTerapi.findMany({
    where: milikPasien([patientId]),
    orderBy: TERBARU,
    include: { kunjungan: { select: { patientId: true, unit: true } } },
  });
}

export type BarisBatasTerapi = Awaited<ReturnType<typeof daftar>>[number];

export function cari(id: string, kunjunganId: string) {
  return db().batasTerapi.findFirst({ where: { id, kunjunganId }, select: { id: true, authorUserId: true } });
}

export function buat(data: Prisma.BatasTerapiUncheckedCreateInput, tx: Tx) {
  return db(tx).batasTerapi.create({ data, select: { id: true, authorUserId: true } });
}
