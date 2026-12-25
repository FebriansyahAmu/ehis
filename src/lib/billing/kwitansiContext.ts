import type { InvoiceDetail, PaymentRecord } from "@/components/billing/invoice/invoiceShared";

export interface KwitansiContext {
  detail: InvoiceDetail;
  payment: PaymentRecord;
}
