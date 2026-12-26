import type { BarisKoreksi } from "@/lib/billing/notaKoreksi";
import { db, type Tx } from "@/lib/db/prisma";

export interface CreateNotaData {
  nomor: string;
  invoiceId: string;
  kunjunganId: string;
  finalisasiAt: Date;
  sumber: "Pengembalian";
  sumberId: string;
  alasan: string;
  total: number;
  dibuatOleh: string;
  authorUserId: string;
  items: BarisKoreksi[];
}

export function listBerlaku(invoiceId: string, finalisasiAt: Date, tx?: Tx) {
  return db(tx).notaKoreksi.findMany({
    where: { invoiceId, finalisasiAt },
    include: { items: { orderBy: { id: "asc" } } },
    orderBy: { createdAt: "asc" },
  });
}

export function create({ items, ...kepala }: CreateNotaData, tx: Tx) {
  return tx.notaKoreksi.create({ data: { ...kepala, items: { create: items } }, select: { id: true } });
}

export type NotaKoreksiEntity = Awaited<ReturnType<typeof listBerlaku>>[number];
