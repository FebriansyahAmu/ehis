import type { Metadata } from "next";
import Pengiriman from "@/components/inventory/pengiriman/Pengiriman";

export const metadata: Metadata = { title: "Pengiriman — EHIS Inventory" };

// `?tab=penerimaan|transfer` = tab aktif · `?dok=<uuid>` = dokumen yang dibuka di panel detail
// (disinkronkan komponen lewat history.replaceState; nilai tak dikenal diabaikan).
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; dok?: string | string[] }>;
}) {
  const { tab, dok } = await searchParams;
  return <Pengiriman tabAwal={typeof tab === "string" ? tab : undefined} dokAwal={typeof dok === "string" ? dok : undefined} />;
}
