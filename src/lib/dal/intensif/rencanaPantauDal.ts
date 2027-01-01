import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";

export function listRencana(kunjunganIds: readonly string[], tx?: Tx) {
  return db(tx).rencanaPantau.findMany({ where: { kunjunganId: { in: [...kunjunganIds] } }, orderBy: { createdAt: "asc" } });
}

export type BarisRencana = Awaited<ReturnType<typeof listRencana>>[number];

export function listOksigen(kunjunganIds: readonly string[], tx?: Tx) {
  return db(tx).terapi.findMany({
    where: { kunjunganId: { in: [...kunjunganIds] }, jenis: "Oksigen", deletedAt: null },
    orderBy: { instruksiAt: "asc" },
    select: {
      kunjunganId: true, instruksi: true, instruksiAt: true, berakhirAt: true,
      catatan: { where: { deletedAt: null, jenis: { in: ["Mulai", "Lepas"] } }, select: { jenis: true, waktu: true } },
    },
  });
}

export type BarisOksigen = Awaited<ReturnType<typeof listOksigen>>[number];

export function cari(id: string, kunjunganId: string) {
  return db().rencanaPantau.findFirst({ where: { id, kunjunganId } });
}

export function buat(data: Prisma.RencanaPantauUncheckedCreateInput, tx: Tx) {
  return db(tx).rencanaPantau.create({ data });
}
