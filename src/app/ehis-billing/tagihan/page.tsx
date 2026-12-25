import type { Metadata } from "next";
import DaftarTagihanPage from "@/components/billing/tagihan/DaftarTagihanPage";

export const metadata: Metadata = { title: "Tagihan · EHIS Billing" };

export default function Page() {
  return <DaftarTagihanPage />;
}
