import { listByInvoice as listBaris, type InvoiceItemEntity } from "@/lib/dal/billing/invoiceItemDal";
import { listByInvoice as listPenyesuaian, type ItemAdjustmentEntity } from "@/lib/dal/billing/itemAdjustmentDal";
import type { Tx } from "@/lib/db/prisma";
import type { BillingChargeDTO } from "@/lib/schemas/billing/projection";

export interface RincianBersih {
  items: BillingChargeDTO[];
  subtotal: number;
}

const dariSnapshot = (it: InvoiceItemEntity): BillingChargeDTO => ({
  id: it.id,
  tanggalISO: it.tanggal.toISOString(),
  nama: it.nama,
  sourceModul: it.sourceModul as BillingChargeDTO["sourceModul"],
  sourceRef: it.sourceRef,
  kategori: it.kategori as BillingChargeDTO["kategori"],
  qty: it.qty,
  satuan: it.satuan,
  hargaSatuan: it.hargaSatuan,
  coverage: it.coverage as BillingChargeDTO["coverage"],
  untariffed: it.untariffed,
});

export function nilaiBersih({ voided, qty, hargaSatuan, diskonItem = 0 }: BillingChargeDTO): number {
  return voided ? 0 : Math.max(0, qty * hargaSatuan - diskonItem);
}

function sesuaikan(item: BillingChargeDTO, penyesuaian: ItemAdjustmentEntity | undefined): BillingChargeDTO {
  if (!penyesuaian) return item;
  const { jenis, reduksi, alasan } = penyesuaian;
  if (jenis === "void") return { ...item, voided: true, voidReason: alasan ?? undefined };
  return { ...item, diskonItem: Math.min(item.qty * item.hargaSatuan, reduksi), alasanDiskon: alasan ?? undefined };
}

export async function rincianBersih(baris: BillingChargeDTO[], invoiceId: string | undefined, tx?: Tx): Promise<RincianBersih> {
  const penyesuaian = new Map((invoiceId ? await listPenyesuaian(invoiceId, tx) : []).map((a) => [a.sourceRef, a]));
  const items = baris.map((item) => sesuaikan(item, penyesuaian.get(item.sourceRef)));
  return { items, subtotal: items.reduce((jumlah, item) => jumlah + nilaiBersih(item), 0) };
}

export async function rincianFinal(invoiceId: string, tx?: Tx): Promise<RincianBersih> {
  return rincianBersih((await listBaris(invoiceId, tx)).map(dariSnapshot), invoiceId, tx);
}
