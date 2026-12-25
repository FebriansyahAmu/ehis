import type { PaymentRecord } from "@/components/billing/invoice/invoiceShared";

export interface ShiftPaymentLog extends PaymentRecord {
  invoiceId: string;
  invoiceNo: string;
  pasienNama: string;
  pasienRM: string;
}
