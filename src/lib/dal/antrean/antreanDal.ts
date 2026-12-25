import type { Prisma } from "@/generated/prisma/client";
import { AKSI_PANGGIL, SEBELUM_POLI } from "@/lib/antrean/aturan/alur";
import { DISIAPKAN, RESEP_BERJALAN, type AsalObat } from "@/lib/antrean/aturan/farmasi";
import { MENUNGGU_FARMASI, SIAP_DIPANGGIL } from "@/lib/antrean/aturan/layanan";
import { db, type Tx } from "@/lib/db/prisma";
import {
  STATUS_DI_FARMASI,
  STATUS_DI_LOKET,
  STATUS_GUGUR,
  type CaraBayar,
  type JenisPasien,
  type LayananLoket,
  type StatusAntrean,
  type SumberAntrean,
} from "@/lib/schemas/antrean/nilai";
import { cocokPenanda, type PenandaPasien } from "./identitasDal";

const NAMA_DOKTER = { gelarDepan: true, namaLengkap: true, gelarBelakang: true } as const;

const sertakan = {
  pasien: { select: { id: true, noRm: true, nama: true } },
  poli: { select: { id: true, kode: true, kodeBpjs: true, location: { select: { id: true, nama: true } } } },
  dokter: { select: { id: true, pegawai: { select: NAMA_DOKTER } } },
  slot: { select: { jamMulai: true, jamSelesai: true } },
  loket: { select: { id: true, nama: true, huruf: true, pos: { select: { nama: true } } } },
  kunjungan: { select: { id: true, sep: { select: { status: true, noSep: true, deletedAt: true } } } },
  tasks: { orderBy: { waktu: "asc" } },
  riwayat: {
    where: { aksi: { in: [AKSI_PANGGIL.Admisi, AKSI_PANGGIL.Farmasi] } },
    orderBy: { waktu: "desc" },
    take: 1,
    select: { loket: { select: { id: true, nama: true, posId: true } } },
  },
} satisfies Prisma.AntreanInclude;

export type AntreanEntity = Prisma.AntreanGetPayload<{ include: typeof sertakan }>;

const sertakanKirim = {
  pasien: {
    select: {
      noRm: true,
      nikEnc: true,
      noHp: true,
      penjamin: { where: { deletedAt: null }, select: { tipe: true, nomorEnc: true } },
    },
  },
  poli: { select: { id: true, kodeBpjs: true, location: { select: { nama: true } } } },
  dokter: { select: { id: true, pegawai: { select: NAMA_DOKTER } } },
  slot: true,
  tasks: { orderBy: { taskid: "asc" } },
} satisfies Prisma.AntreanInclude;

export type AntreanKirimEntity = Prisma.AntreanGetPayload<{ include: typeof sertakanKirim }>;

export interface BuatAntrean {
  id?: string;
  kodebooking: string;
  tanggal: Date;
  sumber: SumberAntrean;
  jenisPasien: JenisPasien;
  caraBayar: CaraBayar;
  prioritas?: boolean;
  pasienId?: string;
  poliId?: string;
  dokterId?: string;
  slotId?: string;
  jenisKunjungan?: number;
  nomorReferensi?: string;
  awalan: string;
  angka: number;
  loketId?: string;
  estimasiAt?: Date;
}

export interface PatchAntrean {
  status?: StatusAntrean;
  statusAt?: Date;
  panggilanKe?: number;
  dipanggilAt?: Date;
  alasanBatal?: string;
  loketId?: string;
  pasienId?: string;
  poliId?: string | null;
  poliAwalan?: string;
  poliAngka?: number;
  farmasiAngka?: number;
  farmasiLewatAt?: Date | null;
  dokterId?: string | null;
  slotId?: string | null;
  estimasiAt?: Date | null;
  caraBayar?: CaraBayar;
  jenisKunjungan?: number | null;
  nomorReferensi?: string | null;
}

export async function nomorBerikut(tanggal: Date, awalan: string, tx: Tx): Promise<number> {
  const { angka } = await tx.antreanPenghitung.upsert({
    where: { tanggal_awalan: { tanggal, awalan } },
    create: { tanggal, awalan, angka: 1 },
    update: { angka: { increment: 1 } },
    select: { angka: true },
  });
  return angka;
}

export function create(data: BuatAntrean, tx?: Tx): Promise<AntreanEntity> {
  return db(tx).antrean.create({ data, include: sertakan });
}

export function findById(id: string, tx?: Tx): Promise<AntreanEntity | null> {
  return db(tx).antrean.findUnique({ where: { id }, include: sertakan });
}

export function findByKodebooking(kodebooking: string, tx?: Tx): Promise<AntreanEntity | null> {
  return db(tx).antrean.findUnique({ where: { kodebooking }, include: sertakan });
}

export async function kunciByKodebooking(kodebooking: string, tx: Tx): Promise<AntreanEntity | null> {
  const [baris] = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM antrean.antrean WHERE kodebooking = ${kodebooking} FOR UPDATE
  `;
  return baris ? findById(baris.id, tx) : null;
}

export async function kunciByKunjungan(kunjunganId: string, tx: Tx): Promise<AntreanEntity | null> {
  const [baris] = await tx.$queryRaw<{ id: string }[]>`
    SELECT a.id
    FROM antrean.antrean a
    JOIN encounter.kunjungan k ON k.antrean_kodebooking = a.kodebooking
    WHERE k.id = ${kunjunganId}::uuid
    FOR UPDATE OF a
  `;
  return baris ? findById(baris.id, tx) : null;
}

export async function kunciPasien(pasienId: string, tx: Tx): Promise<void> {
  await tx.$queryRaw`SELECT id FROM pendaftaran.pasien WHERE id = ${pasienId}::uuid FOR NO KEY UPDATE`;
}

export function listMilikPasien(
  pasienId: string,
  tanggal: Date,
  status: readonly StatusAntrean[],
  tx?: Tx,
): Promise<AntreanEntity[]> {
  return db(tx).antrean.findMany({
    where: { pasienId, tanggal, status: { in: [...status] } },
    include: sertakan,
    orderBy: { createdAt: "desc" },
  });
}

export function findUntukKirim(id: string): Promise<AntreanKirimEntity | null> {
  return db().antrean.findUnique({ where: { id }, include: sertakanKirim });
}

export async function ubah(id: string, version: number, patch: PatchAntrean, tx?: Tx): Promise<boolean> {
  const { count } = await db(tx).antrean.updateMany({
    where: { id, version },
    data: { ...patch, version: { increment: 1 } },
  });
  return count === 1;
}

export async function tandaiDidaftarkan(id: string, didaftarkanAt: Date, didaftarkanMode: string): Promise<void> {
  await db().antrean.updateMany({ where: { id }, data: { didaftarkanAt, didaftarkanMode } });
}

const diubahSesudah = (sejak: Date): Prisma.AntreanWhereInput => ({
  OR: [{ updatedAt: { gte: sejak } }, { tasks: { some: { updatedAt: { gte: sejak } } } }],
});

export interface SaringAntrean {
  tanggal: Date;
  status?: StatusAntrean[];
  jenisPasien?: JenisPasien;
  caraBayar?: CaraBayar;
  poliId?: string;
  loketId?: string;
  kunjunganId?: string;
  diubahSejak?: Date;
  adaTask?: true;
  cursor?: string;
  limit: number;
}

export async function list(saring: SaringAntrean): Promise<{ items: AntreanEntity[]; nextCursor: string | null }> {
  const { cursor, limit, status, kunjunganId, diubahSejak, adaTask, ...sama } = saring;
  const baris = await db().antrean.findMany({
    where: {
      ...sama,
      ...(status ? { status: { in: status } } : {}),
      ...(kunjunganId ? { kunjungan: { id: kunjunganId } } : {}),
      ...(diubahSejak ? diubahSesudah(diubahSejak) : {}),
      ...(adaTask ? { tasks: { some: {} } } : {}),
    },
    include: sertakan,
    orderBy: { id: "asc" },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const items = baris.slice(0, limit);
  return { items, nextCursor: baris.length > limit ? items[items.length - 1].id : null };
}

const BER_SEP: Prisma.KunjunganWhereInput = { sep: { status: "Terbit", noSep: { not: null }, deletedAt: null } };

export interface SaringTertinggal {
  sebelum: Date;
  sesudah?: string;
  limit: number;
}

export async function listTertinggal({ sebelum, sesudah, limit }: SaringTertinggal): Promise<string[]> {
  const baris = await db().antrean.findMany({
    where: {
      tanggal: { lt: sebelum },
      status: { in: [...SEBELUM_POLI] },
      NOT: { kunjungan: BER_SEP },
      ...(sesudah ? { id: { gt: sesudah } } : {}),
    },
    select: { id: true },
    orderBy: { id: "asc" },
    take: limit,
  });
  return baris.map(({ id }) => id);
}

export type PasienDicari = { kataNama: string[] } | PenandaPasien;

const cocokPasien = (dicari: PasienDicari): Prisma.PasienWhereInput =>
  "kataNama" in dicari
    ? { AND: dicari.kataNama.map((kata) => ({ nama: { contains: kata, mode: "insensitive" as const } })) }
    : cocokPenanda(dicari);

export interface SaringPasienPoli {
  tanggal: Date;
  pasien: PasienDicari;
  tanggalLahir: Date;
  limit: number;
}

export function cariPasienPoli({ tanggal, pasien, tanggalLahir, limit }: SaringPasienPoli): Promise<AntreanEntity[]> {
  return db().antrean.findMany({
    where: {
      tanggal,
      status: { notIn: [...STATUS_GUGUR] },
      kunjungan: { isNot: null },
      pasien: { ...cocokPasien(pasien), tanggalLahir },
    },
    include: sertakan,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export interface SaringSiapDipanggil {
  layanan: LayananLoket;
  tanggal: Date;
  loketIds?: string[];
  depoKode?: string[];
  jenisPasien?: JenisPasien;
}

function resepDiDepo(depoKode: readonly string[], status: readonly string[]): Prisma.AntreanWhereInput {
  if (depoKode.length === 0) return {};
  const diDepo = [{ depoKode: null }, { depoKode: { in: [...depoKode] } }];
  return { kunjungan: { resepOrder: { some: { deletedAt: null, status: { in: [...status] }, OR: diDepo } } } };
}

const URUT_FARMASI: Prisma.AntreanOrderByWithRelationInput[] = [
  { farmasiLewatAt: { sort: "asc", nulls: "first" } },
  { prioritas: "desc" },
  { farmasiAngka: "asc" },
];
const URUT_LOKET: Prisma.AntreanOrderByWithRelationInput[] = [{ prioritas: "desc" }, { statusAt: "asc" }];

const siapDipanggil = ({
  layanan, tanggal, loketIds, depoKode = [], jenisPasien,
}: SaringSiapDipanggil): Prisma.AntreanWhereInput => ({
  tanggal,
  status: SIAP_DIPANGGIL[layanan],
  ...(layanan === "Farmasi" ? { farmasiAngka: { not: null } } : { loketId: { in: loketIds } }),
  ...resepDiDepo(depoKode, DISIAPKAN),
  ...(jenisPasien ? { jenisPasien } : {}),
});

export function listSiapDipanggil({
  limit, ...saring
}: SaringSiapDipanggil & { limit: number }): Promise<AntreanEntity[]> {
  return db().antrean.findMany({
    where: siapDipanggil(saring),
    include: sertakan,
    orderBy: [...(saring.layanan === "Farmasi" ? URUT_FARMASI : URUT_LOKET), { id: "asc" }],
    take: limit,
  });
}

export const hitungSiapDipanggil = (saring: SaringSiapDipanggil): Promise<number> =>
  db().antrean.count({ where: siapDipanggil(saring) });

export function hitungDiDepan(
  a: Pick<AntreanEntity, "tanggal" | "prioritas" | "statusAt"> & { loketId: string },
  tx?: Tx,
): Promise<number> {
  const lebihDulu = { statusAt: { lt: a.statusAt } };
  return db(tx).antrean.count({
    where: {
      tanggal: a.tanggal,
      loketId: a.loketId,
      status: "MenungguAdmisi",
      ...(a.prioritas ? { prioritas: true, ...lebihDulu } : { OR: [{ prioritas: true }, lebihDulu] }),
    },
  });
}

type NomorFarmasi = Pick<AntreanEntity, "tanggal" | "prioritas" | "farmasiLewatAt"> & { farmasiAngka: number };

function mendahuluiDiFarmasi({ prioritas, farmasiAngka, farmasiLewatAt }: NomorFarmasi): Prisma.AntreanWhereInput {
  if (farmasiLewatAt) return { OR: [{ farmasiLewatAt: null }, { farmasiLewatAt: { lt: farmasiLewatAt } }] };
  const lebihDulu = { farmasiAngka: { lt: farmasiAngka } };
  return { farmasiLewatAt: null, ...(prioritas ? { prioritas, ...lebihDulu } : { OR: [{ prioritas: true }, lebihDulu] }) };
}

const menungguDiFarmasi = (tanggal: Date) =>
  ({ tanggal, status: { in: [...MENUNGGU_FARMASI] }, farmasiAngka: { not: null } }) satisfies Prisma.AntreanWhereInput;

export function hitungDiDepanFarmasi(a: NomorFarmasi, depoKode: readonly string[]): Promise<number> {
  return db().antrean.count({
    where: {
      ...menungguDiFarmasi(a.tanggal),
      ...resepDiDepo(depoKode, RESEP_BERJALAN),
      AND: mendahuluiDiFarmasi(a),
    },
  });
}

export async function listResepMenunggu(tanggal: Date): Promise<AsalObat[][]> {
  const baris = await db().antrean.findMany({
    where: menungguDiFarmasi(tanggal),
    select: {
      kunjungan: {
        select: {
          resepOrder: {
            where: { deletedAt: null, status: { in: [...RESEP_BERJALAN] } },
            select: { status: true, depoKode: true, depoNama: true },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });
  return baris.map(({ kunjungan }) => kunjungan?.resepOrder ?? []);
}

export async function hitungDiLoket(tanggal: Date, tx?: Tx): Promise<Map<string, number>> {
  const baris = await db(tx).antrean.groupBy({
    by: ["loketId"],
    where: { tanggal, status: { in: [...STATUS_DI_LOKET] }, loketId: { not: null } },
    _count: { _all: true },
  });
  return new Map(baris.flatMap((b) => (b.loketId ? [[b.loketId, b._count._all] as const] : [])));
}

export async function hitungPerSlot(
  tanggal: Date,
  slotIds: string[],
  tx?: Tx,
): Promise<{ slotId: string | null; caraBayar: string; jumlah: number }[]> {
  if (slotIds.length === 0) return [];
  const baris = await db(tx).antrean.groupBy({
    by: ["slotId", "caraBayar"],
    where: { tanggal, slotId: { in: slotIds }, status: { notIn: [...STATUS_GUGUR] } },
    _count: { _all: true },
  });
  return baris.map((b) => ({ slotId: b.slotId, caraBayar: b.caraBayar, jumlah: b._count._all }));
}

export async function hitungMengantre(tanggal: Date, status: readonly StatusAntrean[]): Promise<Map<string, number>> {
  const baris = await db().antrean.groupBy({
    by: ["status"],
    where: {
      tanggal,
      status: { in: [...status] },
      NOT: { status: { in: [...STATUS_DI_FARMASI] }, farmasiAngka: null },
    },
    _count: { _all: true },
  });
  return new Map(baris.map((b) => [b.status, b._count._all]));
}

export async function hitungPerPoli(tanggal: Date, status: StatusAntrean): Promise<Map<string, number>> {
  const baris = await db().antrean.groupBy({
    by: ["poliId"],
    where: { tanggal, status, poliId: { not: null } },
    _count: { _all: true },
  });
  return new Map(baris.flatMap((b) => (b.poliId ? [[b.poliId, b._count._all] as const] : [])));
}
