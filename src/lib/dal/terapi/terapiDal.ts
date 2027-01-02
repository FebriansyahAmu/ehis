// terapiDal — Prisma murni medicalrecord.Terapi + TerapiCatatan (tab Terapi IGD/RI/RJ).
// Read menyaring deletedAt: null. Akhiri/hapus/naikkan versi = updateMany ber-penjaga → count
// (0 = kalah balapan / sudah berubah). Tanpa aturan bisnis; terima `tx?`.

import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";

const denganCatatan = {
  catatan: { where: { deletedAt: null }, orderBy: [{ waktu: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.TerapiInclude;

export type TerapiEntity = NonNullable<Awaited<ReturnType<typeof findById>>>;
export type CatatanEntity = TerapiEntity["catatan"][number];

export function kunjunganRingkas(id: string, tx?: Tx) {
  return db(tx).kunjungan.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, unit: true, areaRawat: true, status: true, disposisi: true, waktuKunjungan: true },
  });
}

export function list(kunjunganIds: readonly string[], tx?: Tx) {
  return db(tx).terapi.findMany({
    where: { kunjunganId: { in: [...kunjunganIds] }, deletedAt: null },
    include: denganCatatan,
    orderBy: { instruksiAt: "desc" },
  });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).terapi.findFirst({ where: { id, deletedAt: null }, include: denganCatatan });
}

export interface CreateTerapiData {
  kunjunganId: string;
  jenis: string;
  instruksi: Prisma.InputJsonValue;
  indikasi: string;
  sumber: string;
  dokterInstruksi: string;
  dokterInstruksiId: string | null;
  instruksiAt: Date;
  ditulisOleh: string;
  ditulisByUserId: string | null;
  ditulisByPegawaiId: string | null;
}

export function create(data: CreateTerapiData, tx?: Tx) {
  return db(tx).terapi.create({ data, include: denganCatatan });
}

export function akhiri(
  id: string,
  version: number,
  data: { status: string; berakhirAt: Date; berakhirOleh: string; alasanBerakhir: string | null },
  tx?: Tx,
) {
  return db(tx).terapi
    .updateMany({ where: { id, version, status: "Aktif", deletedAt: null }, data: { ...data, version: { increment: 1 } } })
    .then((r) => r.count);
}

/** Naikkan versi (serialisasi penulisan catatan per terapi). */
export function naikkanVersi(id: string, version: number, tx?: Tx) {
  return db(tx).terapi
    .updateMany({ where: { id, version, status: "Aktif", deletedAt: null }, data: { version: { increment: 1 } } })
    .then((r) => r.count);
}

export function softDelete(id: string, data: { deletedOleh: string; alasanHapus: string }, tx?: Tx) {
  return db(tx).terapi
    .updateMany({ where: { id, deletedAt: null }, data: { ...data, deletedAt: new Date() } })
    .then((r) => r.count);
}

export interface CreateCatatanData {
  terapiId: string;
  kunjunganId: string;
  jenis: string;
  waktu: Date;
  data: Prisma.InputJsonValue;
  catatan: string | null;
  oleh: string;
  byUserId: string | null;
  byPegawaiId: string | null;
}

export function createCatatan(data: CreateCatatanData, tx?: Tx) {
  return db(tx).terapiCatatan.create({ data });
}

export function softDeleteCatatan(id: string, data: { deletedOleh: string; alasanHapus: string }, tx?: Tx) {
  return db(tx).terapiCatatan
    .updateMany({ where: { id, deletedAt: null }, data: { ...data, deletedAt: new Date() } })
    .then((r) => r.count);
}
