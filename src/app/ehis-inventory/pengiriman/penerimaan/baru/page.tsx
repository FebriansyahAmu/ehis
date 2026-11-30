import type { Metadata } from "next";
import FormPenerimaan from "@/components/inventory/pengiriman/FormPenerimaan";

export const metadata: Metadata = { title: "Penerimaan Barang Baru — EHIS Inventory" };

export default function Page() {
  return <FormPenerimaan />;
}
