import type { Metadata } from "next";
import FormPenerimaan from "@/components/inventory/pengiriman/FormPenerimaan";

export const metadata: Metadata = { title: "Penerimaan Barang Baru — EHIS Inventory" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// `?rekanan=<uuid>` = rekanan yang langsung terpilih (dari panel Rekanan; nilai tak valid diabaikan).
export default async function Page({ searchParams }: { searchParams: Promise<{ rekanan?: string | string[] }> }) {
  const { rekanan } = await searchParams;
  return <FormPenerimaan rekananAwal={typeof rekanan === "string" && UUID.test(rekanan) ? rekanan : undefined} />;
}
