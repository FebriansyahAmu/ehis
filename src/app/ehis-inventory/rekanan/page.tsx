import type { Metadata } from "next";
import Rekanan from "@/components/inventory/rekanan/Rekanan";

export const metadata: Metadata = { title: "Rekanan — EHIS Inventory" };

// `?rekanan=<uuid>` = rekanan yang dibuka di panel detail · `?rekanan=baru` = form tambah
// (disinkronkan komponen lewat history.replaceState; nilai tak dikenal diabaikan).
export default async function Page({ searchParams }: { searchParams: Promise<{ rekanan?: string | string[] }> }) {
  const { rekanan } = await searchParams;
  return <Rekanan rekananAwal={typeof rekanan === "string" ? rekanan : undefined} />;
}
