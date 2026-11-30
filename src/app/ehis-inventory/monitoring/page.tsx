import type { Metadata } from "next";
import MonitoringStok from "@/components/inventory/monitoring/MonitoringStok";

export const metadata: Metadata = { title: "Monitoring — EHIS Inventory" };

// `?tampil=pesan|ed|nilai` = tab aktif · `?lokasi=<uuid>` = lingkup lokasi (disinkronkan komponen lewat
// history.replaceState; nilai tak dikenal diabaikan di klien).
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tampil?: string | string[]; lokasi?: string | string[] }>;
}) {
  const { tampil, lokasi } = await searchParams;
  return (
    <MonitoringStok
      tampilAwal={typeof tampil === "string" ? tampil : undefined}
      lokasiAwal={typeof lokasi === "string" ? lokasi : undefined}
    />
  );
}
