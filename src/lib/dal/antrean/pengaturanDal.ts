import type { Prisma } from "@/generated/prisma/client";
import type { PosFarmasi } from "@/lib/antrean/aturan/farmasi";
import { db, type Tx } from "@/lib/db/prisma";
import type { LayananLoket } from "@/lib/schemas/antrean/nilai";

const LOKET_ADMISI = { deletedAt: null, huruf: { not: null } } as const;

const sertakanPos = {
  loket: { where: { deletedAt: null }, orderBy: [{ urutan: "asc" }, { huruf: "asc" }] },
  poli: { select: { poliId: true } },
  depo: {
    select: { location: { select: { id: true, kode: true, nama: true } } },
    orderBy: { location: { nama: "asc" } },
  },
} satisfies Prisma.AntreanPosInclude;

const sertakanPoli = {
  location: { select: { id: true, nama: true, active: true, deletedAt: true } },
} satisfies Prisma.AntreanPoliInclude;

export type PosEntity = Prisma.AntreanPosGetPayload<{ include: typeof sertakanPos }>;
export type PoliEntity = Prisma.AntreanPoliGetPayload<{ include: typeof sertakanPoli }>;
export type LoketEntity = PosEntity["loket"][number];

export interface DataPos {
  nama?: string;
  urutan?: number;
  kelompokPasienBaru?: string[];
}

export interface DataLoket {
  nama?: string;
  huruf?: string;
  terimaNomor?: boolean;
  urutan?: number;
}

export interface DataPoli {
  kode?: string;
  kodeBpjs?: string | null;
  aktif?: boolean;
}

const naikVersi = { version: { increment: 1 } } as const;

export function listPos({ layanan }: { layanan?: LayananLoket } = {}, tx?: Tx): Promise<PosEntity[]> {
  return db(tx).antreanPos.findMany({
    where: { deletedAt: null, layanan },
    include: sertakanPos,
    orderBy: [{ urutan: "asc" }, { nama: "asc" }],
  });
}

export function findPos(id: string, tx?: Tx): Promise<PosEntity | null> {
  return db(tx).antreanPos.findFirst({ where: { id, deletedAt: null }, include: sertakanPos });
}

export function createPos(data: DataPos & { nama: string; layanan: LayananLoket; urutan: number }, tx: Tx): Promise<PosEntity> {
  return tx.antreanPos.create({ data, include: sertakanPos });
}

export async function ubahPos(id: string, version: number, data: DataPos, tx: Tx): Promise<boolean> {
  const { count } = await tx.antreanPos.updateMany({
    where: { id, version, deletedAt: null },
    data: { ...data, ...naikVersi },
  });
  return count === 1;
}

export async function gantiPoliPos(posId: string, poliIds: string[], tx: Tx): Promise<void> {
  await tx.antreanPosPoli.deleteMany({ where: { posId } });
  await tx.antreanPosPoli.createMany({ data: [...new Set(poliIds)].map((poliId) => ({ posId, poliId })) });
}

export async function gantiDepoPos(posId: string, locationIds: string[], tx: Tx): Promise<void> {
  await tx.antreanPosDepo.deleteMany({ where: { posId } });
  await tx.antreanPosDepo.createMany({ data: [...new Set(locationIds)].map((locationId) => ({ posId, locationId })) });
}

export async function listPosFarmasi(): Promise<(PosFarmasi & { nama: string; namaDepo: string[] })[]> {
  return (await listPos({ layanan: "Farmasi" })).map(({ id, nama, depo }) => ({
    id,
    nama,
    depo: depo.map((d) => d.location.kode),
    namaDepo: depo.map((d) => d.location.nama),
  }));
}

export async function listKodeDepoPos(posId: string, tx?: Tx): Promise<string[]> {
  const baris = await db(tx).antreanPosDepo.findMany({ where: { posId }, select: { location: { select: { kode: true } } } });
  return baris.map((b) => b.location.kode);
}

export async function hapusPos(id: string, version: number, kini: Date, tx: Tx): Promise<boolean> {
  const { count } = await tx.antreanPos.updateMany({
    where: { id, version, deletedAt: null },
    data: { deletedAt: kini, ...naikVersi },
  });
  return count === 1;
}

export function findLoket(id: string, tx?: Tx) {
  return db(tx).antreanLoket.findFirst({
    where: { id, deletedAt: null },
    include: { pos: { select: { id: true, nama: true, layanan: true } } },
  });
}

export function listLoketPos(posId: string, tx?: Tx): Promise<{ id: string; nama: string }[]> {
  return db(tx).antreanLoket.findMany({ where: { posId, deletedAt: null }, select: { id: true, nama: true } });
}

export async function listHuruf(tx: Tx): Promise<string[]> {
  const baris = await tx.antreanLoket.findMany({ where: LOKET_ADMISI, select: { huruf: true } });
  return baris.flatMap((b) => b.huruf ?? []);
}

export function createLoket(
  data: { posId: string; nama: string; huruf: string | null; terimaNomor: boolean; urutan: number },
  tx: Tx,
): Promise<LoketEntity> {
  return tx.antreanLoket.create({ data });
}

export function findPemilikHuruf(huruf: string, tx: Tx): Promise<LoketEntity | null> {
  return tx.antreanLoket.findFirst({ where: { huruf, deletedAt: null } });
}

export async function gantiHuruf(id: string, huruf: string | null, tx: Tx): Promise<void> {
  await tx.antreanLoket.update({ where: { id }, data: { huruf, ...naikVersi } });
}

export async function ubahLoket(id: string, version: number, data: DataLoket, tx: Tx): Promise<boolean> {
  const { count } = await tx.antreanLoket.updateMany({
    where: { id, version, deletedAt: null },
    data: { ...data, ...naikVersi },
  });
  return count === 1;
}

export async function hapusLoket(id: string, version: number, kini: Date, tx: Tx): Promise<boolean> {
  const { count } = await tx.antreanLoket.updateMany({
    where: { id, version, deletedAt: null },
    data: { deletedAt: kini, ...naikVersi },
  });
  return count === 1;
}

export async function listCalonLoket(tx?: Tx) {
  const baris = await db(tx).antreanLoket.findMany({
    where: { ...LOKET_ADMISI, terimaNomor: true, pos: { deletedAt: null, layanan: "Admisi" } },
    select: {
      id: true,
      nama: true,
      huruf: true,
      pos: { select: { kelompokPasienBaru: true, poli: { select: { poliId: true } } } },
    },
    orderBy: [{ pos: { urutan: "asc" } }, { urutan: "asc" }, { huruf: "asc" }],
  });
  return baris.flatMap(({ huruf, ...loket }) => (huruf === null ? [] : [{ ...loket, huruf }]));
}

export function listPoli(tx?: Tx): Promise<PoliEntity[]> {
  return db(tx).antreanPoli.findMany({ include: sertakanPoli, orderBy: { kode: "asc" } });
}

export function listPoliDipakai(saring: { aktif?: true } = {}): Promise<PoliEntity[]> {
  return db().antreanPoli.findMany({
    where: { ...saring, location: { active: true, deletedAt: null } },
    include: sertakanPoli,
    orderBy: { kode: "asc" },
  });
}

export const listPoliAktif = (): Promise<PoliEntity[]> => listPoliDipakai({ aktif: true });

export function findPoli(id: string, tx?: Tx): Promise<PoliEntity | null> {
  return db(tx).antreanPoli.findUnique({ where: { id }, include: sertakanPoli });
}

interface Lokasi {
  locationId?: string | null;
  nama?: string | null;
}

export function findPoliByLokasi(lokasi: Lokasi, tx?: Tx): Promise<PoliEntity | null> {
  const where = lokasi.locationId
    ? { locationId: lokasi.locationId }
    : { location: { nama: lokasi.nama ?? "", deletedAt: null } };
  return db(tx).antreanPoli.findFirst({ where, include: sertakanPoli });
}

export function findPoliklinik({ locationId, nama }: Lokasi, tx: Tx): Promise<{ id: string; nama: string } | null> {
  return tx.location.findFirst({
    where: {
      locationType: "Rawat_Jalan",
      active: true,
      deletedAt: null,
      ...(locationId ? { id: locationId } : { nama: nama ?? "" }),
    },
    select: { id: true, nama: true },
  });
}

export async function listKodePoli(tx: Tx): Promise<string[]> {
  return (await tx.antreanPoli.findMany({ select: { kode: true } })).map((p) => p.kode);
}

export async function createPoliBilaBelum(
  data: { locationId: string; kode: string; aktif: boolean },
  tx: Tx,
): Promise<void> {
  await tx.antreanPoli.createMany({ data: [data], skipDuplicates: true });
}

export function createPoli(data: DataPoli & { locationId: string; kode: string }): Promise<PoliEntity> {
  return db().antreanPoli.create({ data, include: sertakanPoli });
}

export async function ubahPoli(id: string, version: number, data: DataPoli, tx: Tx): Promise<boolean> {
  const { count } = await tx.antreanPoli.updateMany({ where: { id, version }, data: { ...data, ...naikVersi } });
  return count === 1;
}
