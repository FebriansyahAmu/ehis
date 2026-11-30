import type { Metadata } from "next";
import Distribusi from "@/components/inventory/distribusi/Distribusi";

export const metadata: Metadata = { title: "Distribusi — EHIS Inventory" };

// `?dok=<uuid>` = permintaan yang dibuka di panel detail (disinkronkan komponen lewat
// history.replaceState; nilai tak dikenal diabaikan).
export default async function Page({ searchParams }: { searchParams: Promise<{ dok?: string | string[] }> }) {
  const { dok } = await searchParams;
  return <Distribusi dokAwal={typeof dok === "string" ? dok : undefined} />;
}
