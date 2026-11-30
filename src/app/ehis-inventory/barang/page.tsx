import type { Metadata } from "next";
import DaftarBarang from "@/components/inventory/barang/DaftarBarang";

export const metadata: Metadata = { title: "Daftar Barang — EHIS Inventory" };

// `?lokasi=<uuid>` = lokasi aktif (disinkronkan komponen lewat history.replaceState).
export default async function Page({ searchParams }: { searchParams: Promise<{ lokasi?: string | string[] }> }) {
  const { lokasi } = await searchParams;
  return <DaftarBarang lokasiAwal={typeof lokasi === "string" ? lokasi : undefined} />;
}
