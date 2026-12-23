import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";
import type { JenisPasien, LayananLoket } from "@/lib/schemas/antrean/nilai";

const sertakan = {
  loket: { select: { id: true, nama: true, huruf: true, posId: true, pos: { select: { nama: true, layanan: true } } } },
} satisfies Prisma.AntreanSesiLoketInclude;

export type SesiLoketEntity = Prisma.AntreanSesiLoketGetPayload<{ include: typeof sertakan }>;

export function listTerbuka(layanan: LayananLoket, sejak: Date): Promise<SesiLoketEntity[]> {
  return db().antreanSesiLoket.findMany({
    where: { ditutupAt: null, dibukaAt: { gte: sejak }, loket: { pos: { layanan } } },
    include: sertakan,
    orderBy: { dibukaAt: "asc" },
  });
}

export async function listLoketDibuka(jenisPasien: JenisPasien, sejak: Date, tx?: Tx): Promise<Set<string>> {
  const baris = await db(tx).antreanSesiLoket.findMany({
    where: { ditutupAt: null, dibukaAt: { gte: sejak }, jenisPasien: { in: ["Semua", jenisPasien] } },
    select: { loketId: true },
  });
  return new Set(baris.map((b) => b.loketId));
}

export function findById(id: string, tx?: Tx): Promise<SesiLoketEntity | null> {
  return db(tx).antreanSesiLoket.findUnique({ where: { id }, include: sertakan });
}

export function findTerbukaPetugas(petugasUserId: string, tx?: Tx): Promise<SesiLoketEntity | null> {
  return db(tx).antreanSesiLoket.findFirst({ where: { petugasUserId, ditutupAt: null }, include: sertakan });
}

export function findTerbukaLoket(loketId: string, tx?: Tx): Promise<SesiLoketEntity | null> {
  return db(tx).antreanSesiLoket.findFirst({ where: { loketId, ditutupAt: null }, include: sertakan });
}

export function create(
  data: { loketId: string; petugas: string; petugasUserId: string; jenisPasien: string; dibukaAt: Date },
  tx: Tx,
): Promise<SesiLoketEntity> {
  return tx.antreanSesiLoket.create({ data, include: sertakan });
}

export async function tutup(id: string, kini: Date, tx: Tx): Promise<boolean> {
  const { count } = await tx.antreanSesiLoket.updateMany({
    where: { id, ditutupAt: null },
    data: { ditutupAt: kini },
  });
  return count === 1;
}
