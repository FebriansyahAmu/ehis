import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";
import type { ButirDinilai } from "@/lib/schemas/intensif/penilaian";

export type BarisPenilaian = Prisma.PenilaianIntensifGetPayload<object>;

export function kunjungan(id: string) {
  return db().kunjungan.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      patientId: true,
      ruanganId: true,
      dilayaniAt: true,
      waktuKunjungan: true,
      mutasi: { where: { status: "Selesai" }, select: { selesaiAt: true, dariKelas: true, keKelas: true } },
    },
  });
}

export function ruangan(id: string) {
  return db().location.findUnique({ where: { id }, select: { id: true, nama: true, locationType: true } });
}

export function gcsTerakhir(kunjunganId: string) {
  return db().observation.findFirst({
    where: { kunjunganId, gcsEye: { gt: 0 }, gcsVerbal: { gt: 0 }, gcsMotor: { gt: 0 } },
    orderBy: [{ waktuObservasi: "desc" }, { createdAt: "desc" }],
    select: { gcsEye: true, gcsVerbal: true, gcsMotor: true, waktuObservasi: true },
  });
}

export function ventilasiBerjalan(kunjunganId: string) {
  return db().ventilasi.findMany({
    where: { kunjunganId, selesaiAt: null, deletedAt: null },
    select: { jenis: true },
  });
}

export function daftar(kunjunganId: string) {
  return db().penilaianIntensif.findMany({ where: { kunjunganId }, orderBy: { createdAt: "desc" } });
}

export function cari(id: string, kunjunganId: string) {
  return db().penilaianIntensif.findFirst({ where: { id, kunjunganId } });
}

export function buat({ butir, ...data }: Omit<Prisma.PenilaianIntensifUncheckedCreateInput, "butir"> & { butir: ButirDinilai[] }) {
  return db().penilaianIntensif.create({ data: { ...data, butir: butir as unknown as Prisma.InputJsonValue } });
}

export async function konfirmasi(id: string, disetujuiAt: Date, disetujuiUserId: string): Promise<void> {
  await db().penilaianIntensif.updateMany({ where: { id, disetujuiAt: null }, data: { disetujuiAt, disetujuiUserId } });
}
