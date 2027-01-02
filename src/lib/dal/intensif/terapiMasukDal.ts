import { db, type Tx } from "@/lib/db/prisma";

export function listTerapiMasuk(kunjunganIds: readonly string[], { mulai, akhir }: { mulai: Date; akhir: Date }, tx?: Tx) {
  return db(tx).terapi.findMany({
    where: {
      kunjunganId: { in: [...kunjunganIds] }, jenis: { in: ["Cairan", "Transfusi"] }, deletedAt: null,
      instruksiAt: { lt: akhir }, OR: [{ berakhirAt: null }, { berakhirAt: { gte: mulai } }],
    },
    select: { id: true, jenis: true, instruksi: true, catatan: { where: { deletedAt: null }, select: { jenis: true, waktu: true, data: true } } },
  });
}

export type BarisTerapiMasuk = Awaited<ReturnType<typeof listTerapiMasuk>>[number];
