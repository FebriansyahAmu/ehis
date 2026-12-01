import type { Metadata } from "next";
import FormTransfer from "@/components/inventory/pengiriman/FormTransfer";

export const metadata: Metadata = { title: "Transfer Antar Lokasi Baru — EHIS Inventory" };

export default function Page() {
  return <FormTransfer />;
}
