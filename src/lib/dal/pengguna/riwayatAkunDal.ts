import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";
import type { PerubahanAkun } from "@/lib/pengguna/riwayat";

const riwayatSelect = {
  id: true,
  jenis: true,
  sebelum: true,
  sesudah: true,
  alasan: true,
  olehNama: true,
  dicatatAt: true,
} as const satisfies Prisma.RiwayatAkunSelect;

export type RiwayatAkunEntity = Prisma.RiwayatAkunGetPayload<{ select: typeof riwayatSelect }>;

export interface PencatatRiwayat {
  olehId: string;
  olehNama: string;
  dicatatAt: Date;
}

export async function catat(akunId: string, perubahan: readonly PerubahanAkun[], pencatat: PencatatRiwayat, tx: Tx): Promise<void> {
  await tx.riwayatAkun.createMany({ data: perubahan.map((isi) => ({ akunId, ...isi, ...pencatat })) });
}

export async function list(
  { akunId, cursor, limit }: { akunId: string; cursor?: string; limit: number },
  tx?: Tx,
): Promise<{ items: RiwayatAkunEntity[]; nextCursor: string | null }> {
  const baris = await db(tx).riwayatAkun.findMany({
    where: { akunId },
    select: riwayatSelect,
    orderBy: [{ dicatatAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const items = baris.slice(0, limit);
  return { items, nextCursor: baris.length > limit ? items[items.length - 1].id : null };
}
