import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";

export type BarisPertemuan = Prisma.PertemuanKeluargaGetPayload<object>;

export function daftar(kunjunganIds: readonly string[]) {
  return db().pertemuanKeluarga.findMany({
    where: { kunjunganId: { in: [...kunjunganIds] }, deletedAt: null },
    orderBy: [{ waktu: "desc" }, { createdAt: "desc" }],
  });
}

export function cari(id: string, kunjunganIds: readonly string[]) {
  return db().pertemuanKeluarga.findFirst({ where: { id, kunjunganId: { in: [...kunjunganIds] } } });
}

export function buat(data: Prisma.PertemuanKeluargaUncheckedCreateInput) {
  return db().pertemuanKeluarga.create({ data });
}

export async function hapus(id: string, alasanHapus: string, deletedAt: Date): Promise<boolean> {
  const { count } = await db().pertemuanKeluarga.updateMany({ where: { id, deletedAt: null }, data: { deletedAt, alasanHapus } });
  return count > 0;
}
