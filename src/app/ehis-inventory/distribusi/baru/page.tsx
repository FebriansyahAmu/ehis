import type { Metadata } from "next";
import FormDistribusi from "@/components/inventory/distribusi/FormDistribusi";

export const metadata: Metadata = { title: "Permintaan Distribusi Baru — EHIS Inventory" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// `?salin=<uuid>` = isi rute & barang dari permintaan lain (nilai tak valid diabaikan).
export default async function Page({ searchParams }: { searchParams: Promise<{ salin?: string | string[] }> }) {
  const { salin } = await searchParams;
  return <FormDistribusi salinId={typeof salin === "string" && UUID.test(salin) ? salin : undefined} />;
}
