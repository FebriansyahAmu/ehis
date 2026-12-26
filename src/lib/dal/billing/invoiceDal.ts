// invoiceDal — Prisma murni billing.Invoice (1/kunjungan). Tanpa aturan bisnis. Terima `tx?`.

import { db, type Tx } from "@/lib/db/prisma";

export interface CreateInvoiceData {
  kunjunganId: string;
  noInvoice: string;
  createdBy?: string | null;
  authorUserId?: string | null;
}

export function findByKunjungan(kunjunganId: string, tx?: Tx) {
  return db(tx).invoice.findUnique({ where: { kunjunganId } });
}

export function findById(id: string, tx?: Tx) {
  return db(tx).invoice.findUnique({ where: { id } });
}

export function create(data: CreateInvoiceData, tx?: Tx) {
  return db(tx).invoice.create({ data });
}

export interface InvoiceDraft {
  diskonInvoice: number;
  materai: number;
  ppnPct: number;
}

export async function kunciDraft(id: string, tx: Tx): Promise<InvoiceDraft | null> {
  const [baris] = await tx.$queryRaw<InvoiceDraft[]>`
    SELECT diskon_invoice AS "diskonInvoice", materai, ppn_pct AS "ppnPct" FROM billing.invoice
    WHERE id = ${id}::uuid AND status = 'Draft'
    FOR NO KEY UPDATE`;
  return baris ?? null;
}

export interface InvoiceFinal extends InvoiceDraft {
  id: string;
  finalizedAt: Date;
  totalFinal: number;
  totalKoreksi: number;
}

export async function kunciFinal(kunjunganId: string, tx: Tx): Promise<InvoiceFinal | null> {
  const [baris] = await tx.$queryRaw<InvoiceFinal[]>`
    SELECT id::text, finalized_at AS "finalizedAt", total_final AS "totalFinal", total_koreksi AS "totalKoreksi",
           diskon_invoice AS "diskonInvoice", materai, ppn_pct AS "ppnPct"
    FROM billing.invoice
    WHERE kunjungan_id = ${kunjunganId}::uuid AND status = 'Final'
    FOR NO KEY UPDATE`;
  return baris ?? null;
}

export function tambahKoreksi(id: string, nilai: number, tx: Tx) {
  return tx.invoice.update({
    where: { id },
    data: { totalKoreksi: { increment: nilai }, version: { increment: 1 } },
    select: { id: true },
  });
}

export async function tandaiBerubah(kunjunganId: string, tx: Tx): Promise<boolean> {
  await tx.invoice.updateMany({ where: { kunjunganId, status: "Draft" }, data: { version: { increment: 1 } } });
  return (await tx.invoice.count({ where: { kunjunganId, status: "Final" } })) === 0;
}

export interface AdjustmentData {
  diskonInvoice: number;
  materai: number;
  ppnPct: number;
  catatan?: string | null;
}

/** Update penyesuaian level-invoice ter-guard versi (optimistic). Return count: 1 = berhasil. */
export async function updateAdjustment(
  id: string,
  data: AdjustmentData,
  expectedVersion: number | undefined,
  tx?: Tx,
): Promise<number> {
  const where = expectedVersion === undefined ? { id } : { id, version: expectedVersion };
  const r = await db(tx).invoice.updateMany({
    where,
    data: {
      diskonInvoice: data.diskonInvoice,
      materai: data.materai,
      ppnPct: data.ppnPct,
      catatan: data.catatan ?? null,
      version: { increment: 1 },
    },
  });
  return r.count;
}

export interface FinalizeStamp {
  finalizedBy: string | null;
  finalizedByUserId: string | null;
  totalFinal: number;
}

/**
 * Draft → Final (finalize). Guard status='Draft' + versi (optimistic). Return count: 1 = berhasil.
 * Idempoten-aman: invoice yang sudah Final tak akan ke-update (count 0).
 */
export async function setFinal(
  id: string,
  stamp: FinalizeStamp,
  expectedVersion: number | undefined,
  tx?: Tx,
): Promise<number> {
  const where =
    expectedVersion === undefined
      ? { id, status: "Draft" }
      : { id, status: "Draft", version: expectedVersion };
  const r = await db(tx).invoice.updateMany({
    where,
    data: {
      status: "Final",
      finalizedAt: new Date(),
      finalizedBy: stamp.finalizedBy,
      finalizedByUserId: stamp.finalizedByUserId,
      totalFinal: stamp.totalFinal,
      totalKoreksi: 0,
      version: { increment: 1 },
    },
  });
  return r.count;
}

/** Final → Draft (reopen). Guard status='Final' + versi. Bersihkan stempel finalize. */
export async function setDraft(
  id: string,
  expectedVersion: number | undefined,
  tx?: Tx,
): Promise<number> {
  const where =
    expectedVersion === undefined
      ? { id, status: "Final" }
      : { id, status: "Final", version: expectedVersion };
  const r = await db(tx).invoice.updateMany({
    where,
    data: {
      status: "Draft",
      finalizedAt: null,
      finalizedBy: null,
      finalizedByUserId: null,
      totalFinal: null,
      totalKoreksi: 0,
      version: { increment: 1 },
    },
  });
  return r.count;
}

export type InvoiceEntity = NonNullable<Awaited<ReturnType<typeof findById>>>;
