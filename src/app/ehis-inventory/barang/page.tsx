import type { Metadata } from "next";
import DaftarBarang from "@/components/inventory/barang/DaftarBarang";

export const metadata: Metadata = { title: "Daftar Barang — EHIS Inventory" };

// `?lokasi=<uuid>` = lokasi aktif (disinkronkan komponen lewat history.replaceState) · `?cari=` = isian
// awal kolom cari (tautan dari Monitoring), dibatasi panjangnya.
export default async function Page({ searchParams }: { searchParams: Promise<{ lokasi?: string | string[]; cari?: string | string[] }> }) {
  const { lokasi, cari } = await searchParams;
  return (
    <DaftarBarang
      lokasiAwal={typeof lokasi === "string" ? lokasi : undefined}
      cariAwal={typeof cari === "string" ? cari.slice(0, 100) : undefined}
    />
  );
}
