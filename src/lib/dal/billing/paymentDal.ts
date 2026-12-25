// paymentDal — Prisma murni billing.Payment. Tanpa aturan bisnis. Terima `tx?`. Void bukan delete.

import { db, type Tx } from "@/lib/db/prisma";

export interface CreatePaymentData {
  id?: string;
  invoiceId: string;
  noKwitansi: string;
  metode: string;
  kategori: string;
  nominal: number;
  kasir: string;
  authorUserId?: string | null;
  shiftId?: string | null;
  source?: string | null;
  bank?: string | null;
  noRef?: string | null;
  bukti?: string | null;
  catatan?: string | null;
}

export function create(data: CreatePaymentData, tx?: Tx) {
  return db(tx).payment.create({ data });
}

export function listByInvoice(invoiceId: string, tx?: Tx) {
  return db(tx).payment.findMany({ where: { invoiceId }, orderBy: { createdAt: "desc" } });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).payment.findUnique({ where: { id } });
}

export async function idShiftTertutup(ids: string[], tx?: Tx): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const baris = await db(tx).$queryRaw<{ id: string }[]>`
    SELECT p.id::text AS id FROM billing.payment p
    JOIN billing.shift s ON s.id::text = p.shift_id
    WHERE p.id = ANY(${ids}::uuid[]) AND s.status = 'Closed'`;
  return new Set(baris.map(({ id }) => id));
}

export async function jumlahDiterima(kunjunganId: string, tx?: Tx): Promise<number> {
  const { _sum } = await db(tx).payment.aggregate({
    where: { voided: false, invoice: { kunjunganId } },
    _sum: { nominal: true },
  });
  return _sum.nominal ?? 0;
}

/** Void ter-guard (atomik via where) — hanya bila belum voided. Return count: 1 = berhasil. */
export async function voidGuarded(
  id: string,
  invoiceId: string,
  data: { voidReason: string; voidedBy: string },
  tx?: Tx,
): Promise<number> {
  const r = await db(tx).payment.updateMany({
    where: { id, invoiceId, voided: false },
    data: { voided: true, voidReason: data.voidReason, voidedBy: data.voidedBy, voidedAt: new Date() },
  });
  return r.count;
}

export type PaymentEntity = NonNullable<Awaited<ReturnType<typeof findById>>>;
