import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";

const slotHidup = {
  where: { deletedAt: null },
  orderBy: [{ hari: "asc" }, { jamMulai: "asc" }],
} satisfies Prisma.JadwalDokter$slotsArgs;

const namaPegawai = { gelarDepan: true, namaLengkap: true, gelarBelakang: true } satisfies Prisma.PegawaiSelect;

const sertakan = {
  dokter: { select: { id: true, statusPraktik: true, pegawai: { select: namaPegawai } } },
  location: { select: { id: true, nama: true, antreanPoli: { select: { kode: true, aktif: true } } } },
  slots: slotHidup,
} satisfies Prisma.JadwalDokterInclude;

export type JadwalDokterEntity = Prisma.JadwalDokterGetPayload<{ include: typeof sertakan }>;
export type JadwalSlotEntity = JadwalDokterEntity["slots"][number];

export interface DataSlot {
  hari: number;
  jamMulai: string;
  jamSelesai: string;
  kuotaJkn: number;
  kuotaNonJkn: number;
  menitPerPasien: number;
}

export function list(saring: { locationId?: string; dokterId?: string }): Promise<JadwalDokterEntity[]> {
  return db().jadwalDokter.findMany({
    where: { ...saring, dokter: { deletedAt: null } },
    include: sertakan,
    orderBy: [{ location: { nama: "asc" } }, { createdAt: "asc" }],
  });
}

export function findById(id: string, tx?: Tx): Promise<JadwalDokterEntity | null> {
  return db(tx).jadwalDokter.findUnique({ where: { id }, include: sertakan });
}

export function listHari(
  hari: number,
  saring: { locationIds?: string[]; dokterId?: string } = {},
  tx?: Tx,
): Promise<JadwalDokterEntity[]> {
  return db(tx).jadwalDokter.findMany({
    where: {
      status: "Aktif",
      dokter: { deletedAt: null, statusPraktik: "Aktif" },
      ...(saring.locationIds ? { locationId: { in: saring.locationIds } } : {}),
      ...(saring.dokterId ? { dokterId: saring.dokterId } : {}),
      slots: { some: { hari, deletedAt: null } },
    },
    include: { ...sertakan, slots: { ...slotHidup, where: { deletedAt: null, hari } } },
  });
}

export async function listHariPraktik(dokterId: string, locationId: string, tx?: Tx): Promise<number[]> {
  const slots = await db(tx).jadwalSlot.findMany({
    where: {
      deletedAt: null,
      jadwal: { dokterId, locationId, status: "Aktif", dokter: { deletedAt: null, statusPraktik: "Aktif" } },
    },
    distinct: ["hari"],
    orderBy: { hari: "asc" },
    select: { hari: true },
  });
  return slots.map(({ hari }) => hari);
}

export function listPraktikPoli() {
  return db().jadwalDokter.findMany({
    where: {
      status: "Aktif",
      dokter: { deletedAt: null, statusPraktik: "Aktif" },
      location: { antreanPoli: { aktif: true } },
      slots: { some: { deletedAt: null } },
    },
    orderBy: [{ location: { nama: "asc" } }, { createdAt: "asc" }],
    select: {
      dokter: { select: { pegawai: { select: namaPegawai } } },
      location: { select: { nama: true, antreanPoli: { select: { id: true, kode: true } } } },
      slots: { ...slotHidup, select: { id: true, hari: true, jamMulai: true, jamSelesai: true } },
    },
  });
}

export function listPilihanDokter() {
  return db().dokter.findMany({
    where: { deletedAt: null, statusPraktik: "Aktif" },
    orderBy: { pegawai: { namaLengkap: "asc" } },
    select: { id: true, spesialisKode: true, pegawai: { select: namaPegawai } },
  });
}

export function findSlot(slotId: string, tx?: Tx) {
  return db(tx).jadwalSlot.findFirst({
    where: { id: slotId, deletedAt: null, jadwal: { status: "Aktif" } },
    include: { jadwal: { select: { dokterId: true, locationId: true } } },
  });
}

export function create(
  data: { dokterId: string; locationId: string; status: string; slots: DataSlot[] },
): Promise<JadwalDokterEntity> {
  const { slots, ...kepala } = data;
  return db().jadwalDokter.create({ data: { ...kepala, slots: { create: slots } }, include: sertakan });
}

export async function ubah(
  id: string,
  version: number,
  data: { status?: string; sumber: string },
  tx: Tx,
): Promise<boolean> {
  const { count } = await tx.jadwalDokter.updateMany({
    where: { id, version },
    data: { ...data, version: { increment: 1 } },
  });
  return count === 1;
}

export function hitungAntrean(jadwalId: string, tx: Tx): Promise<number> {
  return tx.antrean.count({ where: { slot: { jadwalId } } });
}

export async function hapus(id: string, version: number, tx: Tx): Promise<boolean> {
  await tx.jadwalSlot.deleteMany({ where: { jadwalId: id } });
  const { count } = await tx.jadwalDokter.deleteMany({ where: { id, version } });
  return count === 1;
}

export function listSlotTerhapus(jadwalId: string, tx: Tx): Promise<JadwalSlotEntity[]> {
  return tx.jadwalSlot.findMany({
    where: { jadwalId, deletedAt: { not: null } },
    orderBy: { deletedAt: "desc" },
  });
}

export async function hapusSlot(ids: string[], kini: Date, tx: Tx): Promise<void> {
  if (ids.length > 0) await tx.jadwalSlot.updateMany({ where: { id: { in: ids } }, data: { deletedAt: kini } });
}

export async function tambahSlot(jadwalId: string, slots: DataSlot[], tx: Tx): Promise<void> {
  if (slots.length > 0) await tx.jadwalSlot.createMany({ data: slots.map((s) => ({ ...s, jadwalId })) });
}

export async function simpanSlot(id: string, slot: DataSlot, tx: Tx): Promise<void> {
  await tx.jadwalSlot.update({ where: { id }, data: { ...slot, deletedAt: null } });
}
